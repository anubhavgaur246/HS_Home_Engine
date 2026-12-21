from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.config import settings
from core.database import get_db
from core.security import hash_password
from modules.users.models import User
from shared.constants import ResponseMessageConstants
from shared.enums import RoleType
from shared.utils import generic_json_response
from .schemas import EmailLinkCompletion, EmailLinkRequest, LoginPayload, ResetPasswordPayload
from .services import (
    authenticate,
    complete_auth_link,
    create_access_token,
    decode_access_token,
    ensure_super_admin,
    request_auth_link,
)

TEMPORARY_PASSWORD = "temporary_password"


router = APIRouter(prefix="/auth")


def _request_link(
    payload: EmailLinkRequest,
    db: Session,
    purpose: str,
    background_tasks: BackgroundTasks | None = None,
):
    if not settings.SMTP_HOST or not settings.SMTP_FROM_EMAIL:
        return generic_json_response(
            success=False,
            status_code=503,
            message="Email delivery is not configured. Contact your administrator.",
            data=None,
            error="Email delivery is not configured.",
        )

    normalized_email = payload.email.strip().lower()
    user = db.scalar(select(User).where(User.hs_email_id == normalized_email))
    if user is None:
        domain = normalized_email.split("@", 1)[1] if "@" in normalized_email else ""
        if purpose == "setup" and domain.startswith("highspring."):
            local_part = normalized_email.split("@", 1)[0]
            if "." in local_part:
                first_name, last_name = local_part.split(".", 1)
            else:
                first_name, last_name = local_part, None
            demo_user = User(
                hs_email_id=normalized_email,
                password=hash_password(TEMPORARY_PASSWORD),
                first_name=first_name,
                last_name=last_name,
                role=RoleType.DEMO_USER,
                from_teamsphere=False,
                is_password_reset_required=True,
            )
            db.add(demo_user)
            try:
                db.commit()
                db.refresh(demo_user)
            except IntegrityError:
                db.rollback()
                demo_user = db.scalar(select(User).where(User.hs_email_id == normalized_email))
                if demo_user is None:
                    raise
            user = demo_user
        else:
            return generic_json_response(
                success=False,
                status_code=404,
                message="Email is not registered.",
                data=None,
                error="Email is not registered.",
            )

    if purpose == "setup" and not user.is_password_reset_required:
        return generic_json_response(
            success=False,
            status_code=400,
            message="This account is already set up.",
            data=None,
            error="This account is already set up.",
        )

    queued = request_auth_link(db, payload.email, purpose, background_tasks, user=user)
    return generic_json_response(
        success=True,
        status_code=200,
        message=(
            "Email is queued"
            if queued
            else "If an eligible account exists, an email has been queued."
        ),
        data=None,
        error=None,
    )


@router.post("/signup")
def request_account_setup(
    payload: EmailLinkRequest,
    db: Session = Depends(get_db),
    background_tasks: BackgroundTasks = None,
):
    return _request_link(payload, db, "setup", background_tasks)


@router.post("/forgot-password")
def request_password_reset(
    payload: EmailLinkRequest,
    db: Session = Depends(get_db),
    background_tasks: BackgroundTasks = None,
):
    return _request_link(payload, db, "recovery", background_tasks)


@router.post("/complete-password-link")
def complete_password_link(payload: EmailLinkCompletion, db: Session = Depends(get_db)):
    try:
        user = complete_auth_link(db, payload.token, payload.new_password)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.PASSWORD_RESET_SUCCESSFULLY,
            data={"email": user.hs_email_id},
            error=None,
        )
    except HTTPException as exc:
        return generic_json_response(
            success=False,
            status_code=exc.status_code,
            message=str(exc.detail),
            data=None,
            error=str(exc.detail),
        )


@router.post("/login")
def login(
    payload: LoginPayload,
    db: Session = Depends(get_db),
    background_tasks: BackgroundTasks = None,
):
    try:
        ensure_super_admin(db)
        user = authenticate(db, payload.email, payload.password)

        if user.is_password_reset_required:
            setup_link_sent = request_auth_link(
                db, user.hs_email_id, "setup", background_tasks, user=user
            )
            return generic_json_response(
                success=True,
                status_code=200,
                message=(
                    "Email is queued"
                    if setup_link_sent
                    else "Your account needs setup, but the email could not be queued. Contact your administrator."
                ),
                data={
                    "requires_password_reset": True,
                    "setup_link_sent": setup_link_sent,
                    "email": user.hs_email_id,
                },
                error=None,
            )

        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.LOGIN_SUCCESSFULL,
            data={
                "id": user.id,
                "access_token": create_access_token(user),
                "email": user.hs_email_id,
                "ldap": user.ldap,
                "role": user.role.value,
                "level": user.level,
                "team": user.team,
                "programme_name": user.programme_name,
                "projectname": user.projectname,
                "manager": user.manager,
                "lead": user.lead,
                "requires_password_reset": False,
            },
            error=None,
        )
    except HTTPException as exc:
        return generic_json_response(
            success=False,
            status_code=exc.status_code,
            message=str(exc.detail),
            data=None,
            error=str(exc.detail),
        )


@router.post("/reset-password")
def reset_password(payload: ResetPasswordPayload, db: Session = Depends(get_db)):
    try:
        claims = decode_access_token(payload.token)
        if not claims.get("reset_password"):
            raise HTTPException(status_code=401, detail="Invalid reset token")

        user = db.scalar(select(User).where(User.id == int(claims.get("sub"))))
        if user is None:
            raise HTTPException(status_code=404, detail="User not found")

        user.password = hash_password(payload.new_password)
        user.is_password_reset_required = False
        db.commit()

        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.PASSWORD_RESET_SUCCESSFULLY,
            data={
                "id": user.id,
                "email": user.hs_email_id,
                "ldap": user.ldap,
                "role": user.role.value,
                "level": user.level,
                "team": user.team,
                "programme_name": user.programme_name,
                "projectname": user.projectname,
                "manager": user.manager,
                "lead": user.lead,
                "requires_password_reset": False,
            },
            error=None,
        )
    except HTTPException as exc:
        return generic_json_response(
            success=False,
            status_code=exc.status_code,
            message=ResponseMessageConstants.INTERNAL_SERVER_ERROR,
            data=None,
            error=str(exc.detail),
        )
