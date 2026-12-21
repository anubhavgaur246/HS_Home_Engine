from typing import Any
from pydantic import BaseModel, Field


class FAQType(BaseModel):
    key: str
    label: str
    description: str


class FAQListResponse(BaseModel):
    faqs: list[FAQType]


class ChatbotQueryRequest(BaseModel):
    tool_id: int = Field(gt=0)
    faq_type: str = Field(min_length=1)


class VideoDemoResponse(BaseModel):
    tool_id: int
    tool_name: str
    video_url: str | None


class UserGuideResponse(BaseModel):
    tool_id: int
    tool_name: str
    user_guide_url: str | None


class ToolOverviewResponse(BaseModel):
    tool_id: int
    name: str
    link: str | None
    description: str | None
    video_url: str | None
    user_guide_url: str | None
    is_product_live: bool | None
    is_upcoming: bool | None
    image_url: str | None


class POCContactResponse(BaseModel):
    tool_id: int
    tool_name: str
    poc: dict[str, Any] | None


class ChatbotQueryResponse(BaseModel):
    data: VideoDemoResponse | UserGuideResponse | ToolOverviewResponse | POCContactResponse