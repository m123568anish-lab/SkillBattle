"""
=========================================================

SkillBattle

Authentication Response Schemas

=========================================================
"""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel
from pydantic import ConfigDict
from pydantic import computed_field
from pydantic import EmailStr

from app.core.security.roles import RoleResolutionError, resolve_account_role


class UserResponse(BaseModel):

    id: str

    username: str

    email: EmailStr

    full_name: str

    role: str

    account_type: str = "STUDENT"

    requested_role: str | None = None

    status: str = "ACTIVE"

    is_verified: bool

    onboarding_completed: bool = False

    is_superuser: bool = False

    avatar_url: str | None = None

    created_at: datetime

    @computed_field
    @property
    def resolved_role(self) -> str | None:
        try:
            return resolve_account_role(self).value
        except RoleResolutionError:
            return None

    model_config = ConfigDict(
        from_attributes=True,
    )


class TokenResponse(BaseModel):

    access_token: str

    refresh_token: str

    token_type: str = "bearer"

    expires_in: int


class LoginResponse(BaseModel):

    user: UserResponse

    tokens: TokenResponse


class MessageResponse(BaseModel):

    message: str


class RefreshResponse(BaseModel):

    access_token: str

    refresh_token: str

    token_type: str = "bearer"

    expires_in: int
