from __future__ import annotations

from enum import Enum


class AccountRole(str, Enum):
    STUDENT = "student"
    COLLEGE = "college"
    COMPANY = "company"
    ADMIN = "admin"


class RoleResolutionError(ValueError):
    """Raised when persisted account-role fields do not resolve unambiguously."""


_ROLE_ALIASES = {
    "user": AccountRole.STUDENT,
    "student": AccountRole.STUDENT,
    "college": AccountRole.COLLEGE,
    "college_admin": AccountRole.COLLEGE,
    "placement_officer": AccountRole.COLLEGE,
    "faculty": AccountRole.COLLEGE,
    "trainer": AccountRole.COLLEGE,
    "company": AccountRole.COMPANY,
    "company_admin": AccountRole.COMPANY,
    "recruiter": AccountRole.COMPANY,
    "hiring_manager": AccountRole.COMPANY,
    "admin": AccountRole.ADMIN,
    "platform_admin": AccountRole.ADMIN,
    "platform_support": AccountRole.ADMIN,
    "platform_analyst": AccountRole.ADMIN,
}
_ACCOUNT_TYPE_ALIASES = {
    "student": AccountRole.STUDENT,
    "college": AccountRole.COLLEGE,
    "company": AccountRole.COMPANY,
}
_GENERIC_STUDENT_ROLES = {"user", "student"}


def _normalized_value(value: object) -> str | None:
    if value is None:
        return None
    if not isinstance(value, str):
        raise RoleResolutionError("Account role fields must be strings.")
    normalized = value.strip().casefold()
    return normalized or None


def _role_value(value: object, field_name: str) -> AccountRole | None:
    normalized = _normalized_value(value)
    if normalized is None:
        return None
    role = _ROLE_ALIASES.get(normalized)
    if role is None:
        raise RoleResolutionError(f"{field_name} is not a recognized account role.")
    return role


def _account_type_value(value: object) -> AccountRole | None:
    normalized = _normalized_value(value)
    if normalized is None:
        return None
    account_type = _ACCOUNT_TYPE_ALIASES.get(normalized)
    if account_type is None:
        raise RoleResolutionError("account_type is not a recognized account type.")
    return account_type


def resolve_account_role(user: object) -> AccountRole:
    """Resolve the authenticated account's portal role without a student fallback."""
    role_text = _normalized_value(getattr(user, "role", None))
    role = _role_value(role_text, "role")
    account_type = _account_type_value(getattr(user, "account_type", None))
    requested_role = _role_value(
        getattr(user, "requested_role", None),
        "requested_role",
    )
    is_superuser = getattr(user, "is_superuser", False)
    if not isinstance(is_superuser, bool):
        raise RoleResolutionError("is_superuser must be a boolean.")

    values = (role, account_type, requested_role)
    organization_roles = {
        value for value in values if value in {AccountRole.COLLEGE, AccountRole.COMPANY}
    }

    if is_superuser or role is AccountRole.ADMIN:
        if organization_roles:
            raise RoleResolutionError("Administrator and organization roles conflict.")
        return AccountRole.ADMIN

    if len(organization_roles) > 1:
        raise RoleResolutionError("Organization role fields conflict.")

    if organization_roles:
        organization_role = next(iter(organization_roles))
        if account_type is AccountRole.STUDENT:
            raise RoleResolutionError("Organization role conflicts with student account_type.")
        if (
            role_text in _GENERIC_STUDENT_ROLES
            and requested_role is not organization_role
        ):
            raise RoleResolutionError(
                "A generic student role requires a matching requested organization role."
            )
        return organization_role

    if any(value not in {None, AccountRole.STUDENT} for value in values):
        raise RoleResolutionError("Account role fields conflict.")
    if any(value is AccountRole.STUDENT for value in values):
        return AccountRole.STUDENT
    raise RoleResolutionError("No account role is configured.")
