from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from core.database import get_db
from modules.users.services import require_authenticated_user, require_super_admin
from shared.utils import generic_json_response

from .schemas import BugCreatePayload, BugUpdatePayload
from .services import create_bug_service, list_bugs_service, update_bug_service

router = APIRouter(prefix="/bugs")


@router.get("")
def list_bugs(
    db: Session = Depends(get_db),
    _admin=Depends(require_super_admin),
):
    try:
        data = list_bugs_service(db)
        return generic_json_response(
            success=True,
            status_code=200,
            message="Bugs retrieved",
            data=data,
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


@router.post("")
def create_bug(
    payload: BugCreatePayload,
    db: Session = Depends(get_db),
    _user=Depends(require_authenticated_user),
):
    try:
        data = create_bug_service(db, payload)
        return generic_json_response(
            success=True,
            status_code=201,
            message="Bug created",
            data=data,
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


@router.patch("/{bug_id}")
def update_bug(
    bug_id: int,
    payload: BugUpdatePayload,
    db: Session = Depends(get_db),
    _admin=Depends(require_super_admin),
):
    try:
        data = update_bug_service(db, bug_id, payload)
        return generic_json_response(
            success=True,
            status_code=200,
            message="Bug updated",
            data=data,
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
