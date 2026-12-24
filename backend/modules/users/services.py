import math
import logging
from datetime import datetime, timezone

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.security import hash_password
from modules.users.models import DemoQueries, Tools, User
from shared.enums import RoleType
from shared.utils import EmailUtils
from .schemas import (
    AdminCreatePayload,
    DemoRequestPayload,
    ExternalUserUpdatePayload,
    HomeUserCreatePayload,
    ToolCreatePayload,
    ToolUpdatePayload,
    UserUpdatePayload,
)
from .storage import delete_tool_image

security = HTTPBearer()
USER_PAGE_SIZE = 20
TEMPORARY_PASSWORD = "temporary_password"
logger = logging.getLogger(__name__)


def send_demo_request_notification(payload: dict) -> None:
    try:
        tools = ", ".join(payload.get("tools") or []) or "Not specified"
        team = payload.get("team") or "Not specified"
        notes = payload.get("notes") or "None"
        body = (
            "A new tool demo has been requested.\n\n"
            f"Requestor: {payload.get('requestor_name')}\n"
            f"Email: {payload.get('email_id')}\n"
            f"Team/Business Unit: {team}\n"
            f"Tools: {tools}\n"
            f"Notes: {notes}\n"
        )
        html_body = f"""
        <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:24px;color:#1f2937">
          <h2 style="color:#1c5bdb;margin-bottom:16px">New Tool Demo Request</h2>
          <table style="width:100%;border-collapse:collapse">
            <tr><td style="padding:8px 0;font-weight:700;width:160px">Requestor</td><td style="padding:8px 0">{payload.get('requestor_name')}</td></tr>
            <tr><td style="padding:8px 0;font-weight:700">Email</td><td style="padding:8px 0"><a href="mailto:{payload.get('email_id')}">{payload.get('email_id')}</a></td></tr>
            <tr><td style="padding:8px 0;font-weight:700">Team / BU</td><td style="padding:8px 0">{team}</td></tr>
            <tr><td style="padding:8px 0;font-weight:700">Tools</td><td style="padding:8px 0">{tools}</td></tr>
            <tr><td style="padding:8px 0;font-weight:700;vertical-align:top">Notes</td><td style="padding:8px 0;white-space:pre-wrap">{notes}</td></tr>
          </table>
        </div>
        """
        EmailUtils.send_email(
            to_email="anubhav.gaur2@highspring.in",
            subject=f"Demo request from {payload.get('requestor_name')}",
            body=body,
            html_body=html_body,
            cc=["aryan.verma@highspring.in"],
        )
    except Exception:
        logger.exception("Could not send demo request notification")


def create_demo_request(db: Session, payload: DemoRequestPayload) -> dict:
    tool_names = [name.strip() for name in payload.tools if name.strip()]
    detail_parts = []
    if payload.team:
        detail_parts.append(f"Team/Business Unit: {payload.team}")
    if tool_names:
        detail_parts.append(f"Tools: {', '.join(tool_names)}")
    if payload.notes:
        detail_parts.append(f"Notes: {payload.notes}")

    request = DemoQueries(
        requestor_name=payload.requestor_name,
        email_id=payload.email_id,
        notes="\n".join(detail_parts),
        demo_request_date=None,
    )
    db.add(request)
    db.commit()
    db.refresh(request)

    return {
        "id": request.id,
        "requestor_name": request.requestor_name,
        "email_id": request.email_id,
        "team": payload.team,
        "tools": tool_names,
        "notes": payload.notes,
        "demo_request_date": None,
    }


def require_authenticated_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> User:
    from modules.auth.services import decode_access_token

    claims = decode_access_token(credentials.credentials)
    if claims.get("reset_password"):
        raise HTTPException(status_code=403, detail="Password reset token cannot be used")

    try:
        user_id = int(claims.get("sub"))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="Invalid access token") from exc

    user = User(id=user_id)
    if user.deleted_at:
        raise HTTPException(status_code=403, detail="Inactive users cannot log in")

    return user


def require_super_admin(
    credentials: HTTPAuthorizationCredentials = Depends(security),
) -> User:
    token = credentials.credentials
    from modules.auth.services import decode_access_token

    claims = decode_access_token(token)
    if claims.get("reset_password"):
        raise HTTPException(status_code=403, detail="Password reset token cannot manage users")

    role = claims.get("role")
    if role != RoleType.SUPER_ADMIN.value:
        raise HTTPException(status_code=403, detail="Super admin access required")

    try:
        user_id = int(claims.get("sub"))
    except (TypeError, ValueError) as exc:
        raise HTTPException(status_code=401, detail="Invalid access token") from exc

    return User(id=user_id, role=RoleType.SUPER_ADMIN)


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "hs_email_id": user.hs_email_id,
        "ldap": user.ldap,
        "role": user.role.value,
        "level": user.level,
        "team": user.team,
        "programme_name": user.programme_name,
        "projectname": user.projectname,
        "manager": user.manager,
        "lead": user.lead,
        "from_teamsphere": bool(user.from_teamsphere),
        "status": "Inactive" if user.deleted_at else "Active",
        "created_at": user.created_at,
    }


def serialize_tool(tool: Tools) -> dict:
    return {
        "id": tool.id,
        "name": tool.name,
        "link": tool.link,
        "video_url": tool.video_url,
        "user_guide_url": tool.user_guide_url,
        "demo_link": tool.demo_link,
        "poc_id": tool.poc_id,
        "description": tool.description,
        "image_url": tool.image_url,
        "is_product_live": tool.is_product_live,
        "is_upcoming": tool.is_upcoming,
    }


def _user_search_filters(search: str):
    search_term = search.strip()
    if not search_term:
        return []

    pattern = f"%{search_term}%"
    full_name = func.coalesce(User.first_name, "") + " " + func.coalesce(User.last_name, "")
    return [
        or_(
            User.first_name.ilike(pattern),
            User.last_name.ilike(pattern),
            full_name.ilike(pattern),
            User.hs_email_id.ilike(pattern),
            User.google_email.ilike(pattern),
            User.ldap.ilike(pattern),
            User.level.ilike(pattern),
            User.team.ilike(pattern),
            User.projectname.ilike(pattern),
            User.programme_name.ilike(pattern),
        )
    ]


def _user_filters(search: str, role: str, status: str):
    filters = _user_search_filters(search)

    role_term = role.strip().upper()
    if role_term:
        try:
            filters.append(User.role == RoleType(role_term))
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid role filter") from exc

    status_term = status.strip().lower()
    if status_term == "active":
        filters.append(User.deleted_at.is_(None))
    elif status_term == "inactive":
        filters.append(User.deleted_at.is_not(None))
    elif status_term:
        raise HTTPException(status_code=400, detail="Invalid status filter")

    return filters


def list_users_service(db: Session, search: str, page: int, role: str = "", status: str = ""):
    filters = _user_filters(search, role, status)

    total = db.scalar(select(func.count()).select_from(User).where(*filters)) or 0
    users = db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.id)
        .offset((page - 1) * USER_PAGE_SIZE)
        .limit(USER_PAGE_SIZE)
    ).all()
    return {
        "users": [serialize_user(user) for user in users],
        "total": total,
        "page": page,
        "page_size": USER_PAGE_SIZE,
    }


def list_teamsphere_users_service(
    db: Session, search: str, page: int, role: str = "", status: str = ""
):
    filters = [User.from_teamsphere.is_(True), *_user_filters(search, role, status)]

    total = db.scalar(select(func.count()).select_from(User).where(*filters)) or 0
    users = db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.id)
        .offset((page - 1) * USER_PAGE_SIZE)
        .limit(USER_PAGE_SIZE)
    ).all()
    return {
        "users": [serialize_user(user) for user in users],
        "total": total,
        "page": page,
        "page_size": USER_PAGE_SIZE,
        "total_pages": max(1, math.ceil(total / USER_PAGE_SIZE)),
    }


def list_non_teamsphere_users_service(
    db: Session, search: str, page: int, role: str = "", status: str = ""
):
    filters = [User.from_teamsphere.is_(False), *_user_filters(search, role, status)]

    total = db.scalar(select(func.count()).select_from(User).where(*filters)) or 0
    users = db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.id)
        .offset((page - 1) * USER_PAGE_SIZE)
        .limit(USER_PAGE_SIZE)
    ).all()
    return {
        "users": [serialize_user(user) for user in users],
        "total": total,
        "page": page,
        "page_size": USER_PAGE_SIZE,
        "total_pages": max(1, math.ceil(total / USER_PAGE_SIZE)),
    }


def create_home_user_service(db: Session, payload: HomeUserCreatePayload, from_teamsphere: bool = False):
    if payload.role == RoleType.SUPER_ADMIN:
        raise HTTPException(status_code=400, detail="Cannot assign the super admin role")
    if db.scalar(select(User.id).where(User.hs_email_id == payload.email)):
        raise HTTPException(status_code=409, detail="A user with that email already exists")

    user = User(
        hs_email_id=payload.email,
        google_email=payload.google_email,
        ldap=payload.ldap,
        password=hash_password(TEMPORARY_PASSWORD),
        first_name=payload.first_name or payload.email.split("@", 1)[0][:100] or "User",
        last_name=payload.last_name,
        level=payload.level,
        team=payload.team,
        programme_name=payload.programme_name,
        projectname=payload.projectname,
        manager=payload.manager,
        lead=payload.lead,
        role=payload.role,
        from_teamsphere=from_teamsphere,
        is_password_reset_required=True,
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A user with that email already exists") from exc

    return serialize_user(user)


def create_admin_service(db: Session, payload: AdminCreatePayload):
    admin = User(
        hs_email_id=payload.hs_email_id,
        password=hash_password(payload.password),
        first_name=payload.first_name,
        last_name=payload.last_name or None,
        role=RoleType.ADMIN,
        is_password_reset_required=True,
    )
    db.add(admin)
    try:
        db.commit()
        db.refresh(admin)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A user with that email already exists") from exc

    return serialize_user(admin)


def update_user_service(
    db: Session,
    user_id: int,
    payload: UserUpdatePayload,
    *,
    allow_hs_email_change: bool = False,
):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    changes = payload.model_dump(exclude_unset=True)
    status = changes.pop("status", None)

    if (
        "hs_email_id" in changes
        and changes["hs_email_id"] != user.hs_email_id
        and not allow_hs_email_change
    ):
        raise HTTPException(status_code=400, detail="Email address cannot be changed")

    if changes.get("role") == RoleType.SUPER_ADMIN:
        raise HTTPException(status_code=400, detail="Cannot assign the super admin role")
    if user.role == RoleType.SUPER_ADMIN and (changes or status is None):
        raise HTTPException(status_code=403, detail="Super admin accounts cannot be edited here")

    if status is not None:
        user.deleted_at = None if status == "Active" else datetime.now(timezone.utc)

    for field, value in changes.items():
        setattr(user, field, value)

    try:
        db.commit()
        db.refresh(user)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="A user with that email already exists") from exc

    return serialize_user(user)


def update_user_by_email_service(
    db: Session, email: str, payload: ExternalUserUpdatePayload
):
    normalized_email = email.strip().lower()
    user_id = db.scalar(
        select(User.id).where(User.hs_email_id == normalized_email)
    )
    if user_id is None:
        raise HTTPException(status_code=404, detail="User not found")
    return update_user_service(db, user_id, payload)


def delete_user_service(db: Session, user_id: int, actor_id: int):
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")
    if user.id == actor_id:
        raise HTTPException(status_code=400, detail="You cannot delete your own account")
    if user.role == RoleType.SUPER_ADMIN:
        raise HTTPException(status_code=403, detail="Super admin accounts cannot be deleted here")

    db.delete(user)
    db.commit()
    return {"id": user_id}


def list_tools_service(db: Session):
    tools = db.scalars(select(Tools).order_by(Tools.id)).all()
    return {
        "tools": [serialize_tool(tool) for tool in tools],
        "total": len(tools),
    }


def update_tool_service(db: Session, tool_id: int, payload: ToolUpdatePayload):
    tool = db.get(Tools, tool_id)
    if tool is None:
        raise HTTPException(status_code=404, detail="Tool not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(tool, field, value)

    db.commit()
    db.refresh(tool)
    return serialize_tool(tool)


def replace_tool_service(db: Session, tool_id: int, payload: ToolCreatePayload):
    tool = db.get(Tools, tool_id)
    if tool is None:
        raise HTTPException(status_code=404, detail="Tool not found")

    old_image = tool.image_url
    for field, value in payload.model_dump().items():
        setattr(tool, field, value)

    db.commit()
    db.refresh(tool)
    if old_image and old_image != tool.image_url:
        delete_tool_image(old_image)
    return serialize_tool(tool)


def create_tool_service(db: Session, payload: ToolCreatePayload):
    tool = Tools(**payload.model_dump())
    db.add(tool)
    db.commit()
    db.refresh(tool)

    return serialize_tool(tool)


def delete_tool_service(db: Session, tool_id: int):
    tool = db.get(Tools, tool_id)
    if tool is None:
        raise HTTPException(status_code=404, detail="Tool not found")

    image_url = tool.image_url
    db.delete(tool)
    db.commit()
    delete_tool_image(image_url)
    return {"id": tool_id}
