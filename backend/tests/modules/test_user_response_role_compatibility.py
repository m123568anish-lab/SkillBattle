from datetime import datetime
from types import SimpleNamespace

import pytest

from app.models.user import User
from app.modules.auth.schemas.responses import UserResponse


@pytest.mark.parametrize(
    ("role", "account_type", "requested_role", "is_superuser", "expected"),
    [
        ("student", "STUDENT", None, False, "student"),
        ("student", "COLLEGE", "COLLEGE_ADMIN", False, "college"),
        ("student", "COMPANY", "COMPANY_ADMIN", False, "company"),
        ("platform_admin", "STUDENT", None, False, "admin"),
        ("student", "STUDENT", None, True, "admin"),
        ("student", "COLLEGE", "COMPANY_ADMIN", False, None),
        ("unrecognized", "STUDENT", None, False, None),
        ("", "", None, False, None),
    ],
)
def test_user_response_resolves_only_unambiguous_persisted_roles(
    role,
    account_type,
    requested_role,
    is_superuser,
    expected,
):
    user = SimpleNamespace(
        id="synthetic-user",
        username="synthetic",
        email="synthetic@example.com",
        full_name="Synthetic User",
        role=role,
        account_type=account_type,
        requested_role=requested_role,
        status="ACTIVE",
        is_verified=True,
        onboarding_completed=True,
        is_superuser=is_superuser,
        avatar_url=None,
        created_at=datetime(2026, 1, 1),
    )

    response = UserResponse.model_validate(user)

    assert response.resolved_role == expected
    assert response.model_dump()["resolved_role"] == expected


def test_role_resolver_uses_only_existing_user_columns():
    required_columns = {
        "role",
        "account_type",
        "requested_role",
        "is_superuser",
    }

    assert required_columns.issubset(User.__table__.columns.keys())
