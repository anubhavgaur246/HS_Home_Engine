from pydantic import BaseModel, Field, field_validator
import re

from shared.enums import RoleType

ALLOWED_EMAIL_DOMAINS = r"(?:highspring\.[^@\s]+|yopmail\.com)"


def validate_highspring_email(value: str) -> str:
    email = value.strip().lower()
    if not re.fullmatch(rf"[^@\s]+@{ALLOWED_EMAIL_DOMAINS}", email):
        raise ValueError("Use your @highspring.* or @yopmail.com email address")
    return email


class AdminCreatePayload(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    hs_email_id: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=255)

    @field_validator("first_name", "last_name")
    @classmethod
    def trim_names(cls, value):
        return value.strip() if value is not None else value

    @field_validator("hs_email_id")
    @classmethod
    def normalize_email(cls, value):
        return validate_highspring_email(value)


class HomeUserCreatePayload(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    role: RoleType
    first_name: str | None = Field(default=None, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    ldap: str | None = Field(default=None, max_length=100)
    google_email: str | None = Field(default=None, max_length=255)
    level: str | None = Field(default=None, max_length=100)
    team: str | None = Field(default=None, max_length=255)
    programme_name: str | None = Field(default=None, max_length=255)
    projectname: str | None = Field(default=None, max_length=255)
    manager: str | None = Field(default=None, max_length=100)
    lead: str | None = Field(default=None, max_length=100)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        return validate_highspring_email(value)

    @field_validator(
        "first_name",
        "last_name",
        "ldap",
        "google_email",
        "level",
        "team",
        "programme_name",
        "projectname",
        "manager",
        "lead",
    )
    @classmethod
    def normalize_optional_fields(cls, value):
        return value.strip() or None if value is not None else None


class UserUpdatePayload(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    last_name: str | None = Field(default=None, max_length=100)
    hs_email_id: str | None = Field(default=None, min_length=3, max_length=255)
    level: str | None = Field(default=None, max_length=100)
    team: str | None = Field(default=None, max_length=255)
    programme_name: str | None = Field(default=None, max_length=255)
    projectname: str | None = Field(default=None, max_length=255)
    manager: str | None = Field(default=None, max_length=100)
    lead: str | None = Field(default=None, max_length=100)
    role: RoleType | None = None
    status: str | None = Field(default=None, max_length=20)

    @field_validator("first_name", "last_name")
    @classmethod
    def trim_optional_names(cls, value):
        return value.strip() if value is not None else value

    @field_validator("hs_email_id")
    @classmethod
    def normalize_optional_email(cls, value):
        if value is None:
            return value
        return validate_highspring_email(value)

    @field_validator("status")
    @classmethod
    def normalize_status(cls, value):
        if value is None:
            return value
        status = value.strip().lower()
        if status not in {"active", "inactive"}:
            raise ValueError("Status must be Active or Inactive")
        return status.title()


class ExternalUserUpdatePayload(UserUpdatePayload):
    ldap: str | None = Field(default=None, max_length=100)
    google_email: str | None = Field(default=None, max_length=255)

    @field_validator("ldap", "google_email")
    @classmethod
    def normalize_external_optional_fields(cls, value):
        return value.strip() or None if value is not None else None


class ToolUpdatePayload(BaseModel):
    is_product_live: bool | None = None
    is_upcoming: bool | None = None
    demo_link: str | None = Field(default=None, max_length=255)

    @field_validator("demo_link")
    @classmethod
    def trim_demo_link(cls, value):
        return value.strip() if value is not None else value


class ToolCreatePayload(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    link: str | None = Field(default=None, max_length=255)
    video_url: str | None = Field(default=None, max_length=255)
    demo_link: str | None = Field(default=None, max_length=255)
    user_guide_url: str | None = Field(default=None, max_length=255)
    poc_id: int | None = None
    description: str | None = None
    image_url: str | None = Field(default=None, max_length=2048)
    is_product_live: bool = False
    is_upcoming: bool = False

    @field_validator("name", "link", "video_url", "demo_link", "user_guide_url", "description", "image_url")
    @classmethod
    def trim_optional_text(cls, value):
        return value.strip() if value is not None else value


class DemoRequestPayload(BaseModel):
    requestor_name: str = Field(min_length=1, max_length=255)
    email_id: str = Field(min_length=3, max_length=255)
    team: str | None = Field(default=None, max_length=255)
    tools: list[str] = Field(default_factory=list, max_length=100)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("requestor_name", "team", "notes")
    @classmethod
    def trim_demo_optional_text(cls, value):
        return value.strip() or None if value is not None else None

    @field_validator("email_id")
    @classmethod
    def normalize_demo_email(cls, value):
        return value.strip().lower()
