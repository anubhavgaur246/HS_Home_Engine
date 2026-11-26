from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

SeverityType = Literal["Blocker", "High", "Medium", "Low"]
BugStatusType = Literal["open", "progress", "resolved"]


class BugCreatePayload(BaseModel):
    requestor_email: str | None = Field(default=None, max_length=255)
    subject: str = Field(min_length=1, max_length=255)
    issue_details: str | None = Field(default=None)
    tool: str | None = Field(default=None, max_length=255)
    severity: SeverityType = "Medium"
    status: BugStatusType = "open"

    @field_validator("requestor_email", "issue_details", "tool")
    @classmethod
    def normalize_optional(cls, value):
        if value is None:
            return None
        trimmed = value.strip()
        return trimmed or None

    @field_validator("subject")
    @classmethod
    def trim_subject(cls, value):
        return value.strip()


class BugUpdatePayload(BaseModel):
    severity: SeverityType | None = None
    status: BugStatusType | None = None

    @model_validator(mode="after")
    def require_field(self):
        if self.severity is None and self.status is None:
            raise ValueError("Provide severity or status")
        return self
