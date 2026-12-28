"""Placement decisions with no database or execution side effects."""
from datetime import datetime, timezone


def can_enroll(student, college_id, existing):
    return (
        student.account_type == "STUDENT"
        and student.role in {"student", "user"}
        and not student.is_superuser
        and (existing is None or existing.college_id == college_id)
    )


def valid_cohort(college_id, department_id, batch_id, department, batch):
    if department_id is not None and (
        department is None or department.college_id != college_id
    ):
        return False
    if batch_id is None:
        return True
    return (
        batch is not None and batch.college_id == college_id
        and (department_id is None or batch.department_id in (None, department_id))
    )


def interview_started(scheduled_at, now):
    # CompanyInterview stores UTC without a timezone.
    if scheduled_at.tzinfo is None:
        scheduled_at = scheduled_at.replace(tzinfo=timezone.utc)
    return scheduled_at <= now


def has_contact_consent(application, privacy):
    return bool(application.consent_to_recruiters and privacy and privacy.share_contact_info)


def valid_cases(cases):
    return isinstance(cases, list) and 1 <= len(cases) <= 20 and all(
        isinstance(case, dict)
        and isinstance(case.get("input"), str) and len(case["input"]) <= 65536
        and isinstance(case.get("output"), str) and bool(case["output"].strip())
        and len(case["output"]) <= 1048576
        for case in cases
    )


def coding_marks(question, source, judge):
    """Only the existing isolated judge may execute submitted Python programs."""
    cases = question.test_cases_json
    if not valid_cases(cases):
        raise ValueError("This coding question needs valid grading cases. Contact your college.")
    if not isinstance(source, str) or len(source) > 262144:
        raise ValueError("Invalid or oversized coding answer.")
    result = judge(language="python", source_code=source, testcases=cases)
    if result.verdict == "Accepted" and result.passed_tests == result.total_tests == len(cases):
        return float(question.marks)
    return 0.0
