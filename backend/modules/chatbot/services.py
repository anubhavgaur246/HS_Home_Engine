from typing import Optional

from sqlalchemy.orm import Session

from modules.users.models import Tools
from modules.users.services import serialize_tool
from .constants import FAQ_TYPES, VALID_FAQ_KEYS


def get_faq_list():
    return {"faqs": FAQ_TYPES}


def get_tools_list(db: Session):
    from modules.users.services import list_tools_service

    return list_tools_service(db)


def get_tool_by_id(db: Session, tool_id: int) -> Tools | None:
    return db.get(Tools, tool_id)


def get_poc_user(db: Session, poc_id: int) -> dict | None:
    from modules.users.models import User

    user = db.get(User, poc_id)
    if user is None or user.deleted_at is not None:
        return None
    return {
        "id": user.id,
        "name": " ".join(part for part in (user.first_name, user.last_name) if part),
        "hs_email_id": user.hs_email_id,
    }


def handle_video_demo(tool: Tools) -> dict:
    return {
        "tool_id": tool.id,
        "tool_name": tool.name,
        "video_url": tool.video_url,
    }


def handle_user_guide(tool: Tools) -> dict:
    return {
        "tool_id": tool.id,
        "tool_name": tool.name,
        "user_guide_url": tool.user_guide_url,
    }


def handle_tool_overview(tool: Tools) -> dict:
    serialized = serialize_tool(tool)
    return {
        "tool_id": serialized["id"],
        "name": serialized["name"],
        "link": serialized["link"],
        "demo_link": serialized["demo_link"],
        "description": serialized["description"],
        "video_url": serialized["video_url"],
        "user_guide_url": serialized["user_guide_url"],
        "is_product_live": serialized["is_product_live"],
        "is_upcoming": serialized["is_upcoming"],
        "image_url": serialized["image_url"],
    }


def handle_poc_contact(db: Session, tool: Tools) -> dict:
    poc = None
    if tool.poc_id:
        poc = get_poc_user(db, tool.poc_id)
    return {
        "tool_id": tool.id,
        "tool_name": tool.name,
        "poc": poc,
    }


def handle_query(db: Session, tool_id: int, faq_type: str) -> dict:
    if faq_type not in VALID_FAQ_KEYS:
        raise ValueError(f"Invalid FAQ type: {faq_type}. Valid types: {VALID_FAQ_KEYS}")

    tool = get_tool_by_id(db, tool_id)
    if tool is None:
        raise ValueError("Tool not found")

    handlers = {
        "video_demo": handle_video_demo,
        "user_guide": handle_user_guide,
        "tool_overview": handle_tool_overview,
        "poc_contact": lambda t: handle_poc_contact(db, t),
    }

    handler = handlers[faq_type]
    return handler(tool)
