from pydantic import BaseModel, Field


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=180)
    password: str = Field(min_length=1, max_length=200)
    mfa_code: str | None = None


class ForgotPasswordIn(BaseModel):
    email: str = Field(min_length=3, max_length=180)


class ResetPasswordIn(BaseModel):
    token: str = Field(min_length=10)
    new_password: str = Field(min_length=8, max_length=200)


class MfaVerifyIn(BaseModel):
    code: str = Field(min_length=6, max_length=8)


class StaffCreateIn(BaseModel):
    email: str = Field(min_length=3, max_length=180)
    full_name: str = Field(min_length=2, max_length=140)
    phone: str = ""
    password: str = Field(min_length=8, max_length=200)
    permissions: list[str] = Field(default_factory=list)


class StaffUpdateIn(BaseModel):
    full_name: str | None = None
    phone: str | None = None
    active: bool | None = None
    permissions: list[str] | None = None
