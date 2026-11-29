from __future__ import annotations

from datetime import timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_current_admin, get_current_user
from app.core.security.roles import (
    AccountRole,
    RoleResolutionError,
    resolve_account_role,
)
from app.database.session import get_db
from app.models.company import JobPosting
from app.models.user import User
from app.models.battle.battle_config import BattleConfig
from app.modules.company.schemas import CandidateApplicationConsentRequest, CandidateApplicationRequest, CandidateApplicationStatusRequest, CompanyAssessmentCreate, CompanyDashboardResponse, CompanyRegisterRequest, CompanyStatusRequest, CompanySummary, ExternalApplicationRequest, ExternalOpportunitySummaryRequest, InterviewScheduleRequest, JobPostingRequest, JobPostingResponse
from app.modules.battle.schemas import BattleConfigResponse, BattleResponse, CreateBattleRequest
from app.modules.battle.service import battle_service
from app.modules.company.service import company_service
from app.modules.company.external_opportunities import external_opportunity_service

router = APIRouter(prefix="/company", tags=["Company Platform"])


@router.get("/health")
async def health() -> dict[str, str]:
    return {"module": "company", "status": "healthy"}


@router.post("/register", response_model=CompanySummary)
async def register_company(
    payload: CompanyRegisterRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    company = await company_service.register_company(db, current_user, payload.model_dump())
    return CompanySummary(
        id=company.id,
        name=company.name,
        slug=company.slug,
        industry=company.industry,
        website=company.website,
        headquarters=company.headquarters,
        status=company.status,
    )


@router.get("/me", response_model=CompanySummary | None)
async def get_my_company(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    company = await company_service.get_company_for_user(db, current_user)
    if not company:
        return None
    return CompanySummary(
        id=company.id,
        name=company.name,
        slug=company.slug,
        industry=company.industry,
        website=company.website,
        headquarters=company.headquarters,
        status=company.status,
    )


@router.get("/dashboard", response_model=CompanyDashboardResponse)
async def dashboard(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        account_role = resolve_account_role(current_user)
    except RoleResolutionError as exc:
        raise HTTPException(
            status_code=403,
            detail="Your account role is missing or invalid.",
        ) from exc
    if account_role is not AccountRole.COMPANY:
        raise HTTPException(
            status_code=403,
            detail="The company dashboard is only available to company accounts.",
        )
    data = await company_service.get_dashboard(db, current_user)
    return CompanyDashboardResponse(**data)


@router.get("/command-center")
async def command_center(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await company_service.get_company_command_center(db, current_user)


@router.get("/candidates/{candidate_id}/match")
async def candidate_match(
    candidate_id: str,
    job_id: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if job_id <= 0:
        raise HTTPException(status_code=400, detail="job_id is required.")
    return await company_service.get_candidate_match(db, current_user, candidate_id, job_id)


@router.post("/jobs", response_model=JobPostingResponse)
async def create_job(
    payload: JobPostingRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    job = await company_service.create_job(db, current_user, payload.model_dump())
    return JobPostingResponse(
        id=job.id,
        company_id=job.company_id,
        title=job.title,
        location=job.location,
        employment_type=job.employment_type,
        remote_allowed=job.remote_allowed,
        description=job.description,
        required_skills=job.required_skills,
        compensation=job.compensation,
        status=job.status,
    )


@router.get("/jobs", response_model=list[JobPostingResponse])
async def list_jobs(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    jobs = await company_service.list_jobs(db, current_user)
    return [
        JobPostingResponse(
            id=job.id,
            company_id=job.company_id,
            title=job.title,
            location=job.location,
            employment_type=job.employment_type,
            remote_allowed=job.remote_allowed,
            description=job.description,
            required_skills=job.required_skills,
            compensation=job.compensation,
            status=job.status,
            assessment_config_id=await company_service.get_job_assessment_config_id(db, current_user, job.id),
        )
        for job in jobs
    ]


@router.post("/jobs/{job_id}/assessment", response_model=BattleConfigResponse)
async def create_job_assessment(
    job_id: int,
    payload: CompanyAssessmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    config = await company_service.create_job_assessment(db, current_user, job_id, payload.model_dump())
    return config


@router.get("/openings")
async def list_openings(
    q: str = "", category: str | None = None, work_mode: str | None = None,
    employment_type: str | None = None, page: int = Query(1, ge=1), page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    return await company_service.list_openings(db, q=q, category=category, work_mode=work_mode, employment_type=employment_type, page=page, page_size=page_size)


@router.get("/openings/{job_id}")
async def get_opening(job_id: int, db: AsyncSession = Depends(get_db)):
    return await company_service.get_opening(db, job_id)


@router.get("/external-opportunities")
async def search_external_opportunities(
    q: str = Query(..., min_length=2, max_length=120),
    opening_type: str = Query("all", pattern="^(all|internship|entry_level|graduate_program)$"),
    location: str | None = Query(None, max_length=100),
    current_user: User = Depends(get_current_user),
):
    return await external_opportunity_service.search(q, opening_type, location)


@router.post("/external-opportunities/summary")
async def summarize_external_opportunity(
    payload: ExternalOpportunitySummaryRequest,
    current_user: User = Depends(get_current_user),
):
    return {"summary": await external_opportunity_service.summarize(payload)}


@router.get("/saved-opportunities")
async def list_saved_opportunities(db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    return await company_service.list_saved_opportunities(db, current_user)


@router.put("/openings/{job_id}/save")
async def save_opportunity(job_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    saved = await company_service.save_opportunity(db, current_user, job_id)
    return {"job_id": saved.job_id, "saved": True}


@router.delete("/openings/{job_id}/save")
async def unsave_opportunity(job_id: int, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    await company_service.unsave_opportunity(db, current_user, job_id)
    return {"job_id": job_id, "saved": False}


@router.get("/my-applications")
async def list_my_applications(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await company_service.list_user_applications(db, current_user)


@router.put("/my-applications/{application_id}/consent")
async def update_application_consent(
    application_id: int,
    payload: CandidateApplicationConsentRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    application = await company_service.update_application_consent(
        db, current_user, application_id, payload.consent_to_recruiters
    )
    return {"application_id": application.id, "consent_to_recruiters": application.consent_to_recruiters}


@router.post("/my-applications/{application_id}/assessment/start", response_model=BattleResponse)
async def start_application_assessment(
    application_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    application = await company_service.get_application_for_student(db, current_user, application_id)
    result = await db.execute(
        select(JobPosting).where(JobPosting.id == application.job_id)
    )
    job = result.scalar_one()
    config_result = await db.execute(select(BattleConfig).where(BattleConfig.job_id == job.id))
    config = config_result.scalar_one_or_none()
    if not config:
        raise HTTPException(status_code=404, detail="This job has no company assessment.")
    try:
        battle = await battle_service.create_battle(
            db,
            current_user,
            CreateBattleRequest(
                title=f"{job.title} assessment",
                difficulty=config.difficulty,
                config_id=config.id,
                battle_type="company",
                max_players=1,
            ),
        )
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    if battle.questions_data:
        from app.modules.battle.question_engine import question_engine

        battle.questions_data = question_engine.sanitize_sections_for_client(
            battle.questions_data,
            current_section_index=battle.current_section_index,
            is_completed=False,
        )
    return battle


@router.patch("/applications/{application_id}/status")
async def update_application_status(
    application_id: int,
    payload: CandidateApplicationStatusRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    application = await company_service.update_application_status(
        db, current_user, application_id, payload.status
    )
    return {"application_id": application.id, "status": application.status}


@router.post("/applications/{application_id}/interview")
async def schedule_interview(
    application_id: int,
    payload: InterviewScheduleRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    interview = await company_service.schedule_interview(
        db, current_user, application_id, payload.model_dump()
    )
    return {
        "id": interview.id,
        "application_id": interview.application_id,
        "scheduled_at": interview.scheduled_at.replace(tzinfo=timezone.utc).isoformat(),
        "duration_minutes": interview.duration_minutes,
        "meeting_url": interview.meeting_url,
        "status": interview.status,
    }


@router.get("/interviews")
async def list_interviews(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await company_service.list_company_interviews(db, current_user)


@router.post("/interviews/{interview_id}/complete")
async def complete_interview(
    interview_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    interview = await company_service.complete_interview(db, current_user, interview_id)
    return {
        "id": interview.id,
        "application_id": interview.application_id,
        "status": interview.status,
    }


@router.post("/applications")
async def submit_application(
    payload: CandidateApplicationRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    application = await company_service.submit_application(db, current_user, payload.model_dump())
    return {"status": "applied", "application_id": application.id, "job_id": application.job_id}


@router.post("/applications/external")
async def confirm_external_application(payload: ExternalApplicationRequest, db: AsyncSession = Depends(get_db), current_user: User = Depends(get_current_user)):
    if not payload.confirm_applied:
        raise HTTPException(status_code=422, detail="Confirmation is required to record an external application.")
    application = await company_service.confirm_external_application(db, current_user, payload.job_id)
    return {"status": "self_reported_external", "application_id": application.id, "job_id": application.job_id}


@router.get("/candidates")
async def list_candidates(
    job_id: int | None = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await company_service.list_candidates(db, current_user, job_id)


@router.get("/discover")
async def discover_candidates(
    job_id: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await company_service.discover_candidates(db, current_user, job_id)


@router.get("/admin/companies/pending", response_model=list[CompanySummary])
async def list_pending_companies(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    companies = await company_service.list_pending_companies(db)
    return [
        CompanySummary(
            id=company.id,
            name=company.name,
            slug=company.slug,
            industry=company.industry,
            website=company.website,
            headquarters=company.headquarters,
            status=company.status,
        )
        for company in companies
    ]


@router.patch("/admin/companies/{company_id}/status", response_model=CompanySummary)
async def update_company_status(
    company_id: int,
    payload: CompanyStatusRequest,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(get_current_admin),
):
    company = await company_service.update_company_status(db, company_id, payload.status)
    return CompanySummary(
        id=company.id,
        name=company.name,
        slug=company.slug,
        industry=company.industry,
        website=company.website,
        headquarters=company.headquarters,
        status=company.status,
    )
