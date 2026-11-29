from datetime import datetime
from importlib import import_module
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from fastapi import HTTPException

from app.core.dependencies import get_current_admin
from app.core.security.roles import (
    AccountRole,
    RoleResolutionError,
    resolve_account_role,
)
from app.modules.auth.schemas.responses import UserResponse
from app.modules.dashboard import router as student_dashboard_router

college_router = import_module("app.modules.college.router")
company_router = import_module("app.modules.company.router")


def make_user(
    *,
    role: str | None = "student",
    account_type: str | None = "STUDENT",
    requested_role: str | None = None,
    is_superuser: bool = False,
    status: str = "ACTIVE",
) -> SimpleNamespace:
    return SimpleNamespace(
        id="role-test-user",
        role=role,
        account_type=account_type,
        requested_role=requested_role,
        is_superuser=is_superuser,
        status=status,
    )


@pytest.mark.parametrize(
    ("user", "expected"),
    [
        (make_user(role="  STUDENT ", account_type=" student "), AccountRole.STUDENT),
        (make_user(role="USER", account_type="STUDENT"), AccountRole.STUDENT),
        (make_user(role="FACULTY", account_type="COLLEGE"), AccountRole.COLLEGE),
        (
            make_user(
                role=" student ",
                account_type=" company ",
                requested_role=" COMPANY_ADMIN ",
                status="PENDING_VERIFICATION",
            ),
            AccountRole.COMPANY,
        ),
        (
            make_user(role="PLATFORM_SUPPORT", account_type="STUDENT"),
            AccountRole.ADMIN,
        ),
        (
            make_user(role="student", account_type="STUDENT", is_superuser=True),
            AccountRole.ADMIN,
        ),
    ],
)
def test_resolves_known_roles_and_explicit_aliases(user, expected):
    assert resolve_account_role(user) is expected


@pytest.mark.parametrize(
    "user",
    [
        make_user(role=None, account_type=None),
        make_user(role="unknown", account_type="STUDENT"),
        make_user(role="student", account_type="UNKNOWN"),
        make_user(
            role="company_admin",
            account_type="COLLEGE",
            requested_role="COLLEGE_ADMIN",
        ),
        make_user(
            role="student",
            account_type="COMPANY",
            requested_role=None,
        ),
        make_user(
            role="student",
            account_type="STUDENT",
            requested_role="COMPANY_ADMIN",
        ),
    ],
)
def test_missing_invalid_or_conflicting_roles_fail_closed(user):
    with pytest.raises(RoleResolutionError):
        resolve_account_role(user)


@pytest.mark.asyncio
async def test_student_dashboard_accepts_only_resolved_student(monkeypatch):
    dashboard = {"user": {"id": "role-test-user"}}
    service = AsyncMock(return_value=dashboard)
    monkeypatch.setattr(
        student_dashboard_router.dashboard_service,
        "get_dashboard",
        service,
    )

    result = await student_dashboard_router.get_dashboard(
        db=object(),
        current_user=make_user(),
    )

    assert result is dashboard
    service.assert_awaited_once()


@pytest.mark.parametrize(
    "user",
    [
        make_user(role="college_admin", account_type="COLLEGE"),
        make_user(role="company_admin", account_type="COMPANY"),
        make_user(role="admin", account_type="STUDENT"),
        make_user(role="unknown", account_type="STUDENT"),
    ],
)
@pytest.mark.asyncio
async def test_student_dashboard_rejects_other_or_unresolved_roles(user, monkeypatch):
    service = AsyncMock()
    monkeypatch.setattr(
        student_dashboard_router.dashboard_service,
        "get_dashboard",
        service,
    )

    with pytest.raises(HTTPException) as error:
        await student_dashboard_router.get_dashboard(db=object(), current_user=user)

    assert error.value.status_code == 403
    service.assert_not_awaited()


@pytest.mark.asyncio
async def test_college_dashboard_requires_active_college_role(monkeypatch):
    service = AsyncMock(return_value={"college_name": "Test"})
    monkeypatch.setattr(
        college_router.college_service,
        "get_college_dashboard",
        service,
    )

    result = await college_router.get_college_dashboard(
        db=object(),
        current_user=make_user(
            role="COLLEGE_ADMIN",
            account_type="COLLEGE",
        ),
    )

    assert result == {"college_name": "Test"}
    service.assert_awaited_once()

    with pytest.raises(HTTPException) as error:
        await college_router.get_college_dashboard(
            db=object(),
            current_user=make_user(role="student", account_type="STUDENT"),
        )
    assert error.value.status_code == 403


@pytest.mark.asyncio
async def test_company_dashboard_requires_company_role(monkeypatch):
    service = AsyncMock(
        return_value={
            "company": {
                "id": 1,
                "name": "Test Company",
                "slug": "test-company",
                "industry": "Technology",
                "website": "",
                "headquarters": "",
                "status": "verified",
            },
            "jobs_total": 0,
            "active_jobs": 0,
            "candidates_total": 0,
            "shortlisted_total": 0,
            "recent_applications": [],
        }
    )
    monkeypatch.setattr(company_router.company_service, "get_dashboard", service)

    result = await company_router.dashboard(
        db=object(),
        current_user=make_user(
            role="company_admin",
            account_type="COMPANY",
        ),
    )

    assert result.company.slug == "test-company"
    service.assert_awaited_once()

    with pytest.raises(HTTPException) as error:
        await company_router.dashboard(
            db=object(),
            current_user=make_user(role="student", account_type="STUDENT"),
        )
    assert error.value.status_code == 403


@pytest.mark.asyncio
async def test_admin_dependency_uses_canonical_admin_role():
    admin = make_user(role="platform_admin", account_type="STUDENT")
    assert await get_current_admin(current_user=admin) is admin

    with pytest.raises(HTTPException) as error:
        await get_current_admin(current_user=make_user())
    assert error.value.status_code == 403


def test_auth_response_includes_server_resolved_role():
    user = UserResponse.model_validate(
        SimpleNamespace(
            id="student-1",
            username="student",
            email="student@example.com",
            full_name="Student",
            role=" user ",
            account_type="STUDENT",
            requested_role=None,
            status="ACTIVE",
            is_verified=True,
            onboarding_completed=True,
            is_superuser=False,
            avatar_url=None,
            created_at=datetime(2026, 1, 1),
        )
    )

    assert user.resolved_role == "student"
