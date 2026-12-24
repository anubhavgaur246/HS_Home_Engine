from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy.orm import Session

from core.database import get_db
from core.security import require_external_api_key
from modules.users.models import User
from shared.constants import ResponseMessageConstants
from shared.utils import generic_json_response
from .schemas import (
    AdminCreatePayload,
    DemoRequestPayload,
    ExternalUserUpdatePayload,
    HomeUserCreatePayload,
    ToolCreatePayload,
    ToolUpdatePayload,
    UserUpdatePayload,
)
from .storage import download_tool_image, upload_tool_image
from .services import (
    create_admin_service,
    create_demo_request,
    create_home_user_service,
    create_tool_service,
    delete_tool_service,
    delete_user_service,
    list_non_teamsphere_users_service,
    list_teamsphere_users_service,
    list_tools_service,
    list_users_service,
    replace_tool_service,
    require_super_admin,
    send_demo_request_notification,
    update_tool_service,
    update_user_by_email_service,
    update_user_service,
)


router = APIRouter()


@router.get("/users")
def list_users(
    search: str = Query(default="", max_length=255),
    page: int = Query(default=1, ge=1),
    role: str = Query(default="", max_length=50),
    status: str = Query(default="", max_length=20),
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = list_users_service(db, search, page, role, status)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.USERS_RETRIEVED,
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


@router.post("/users")
def create_home_user(
    payload: HomeUserCreatePayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = create_home_user_service(db, payload)
        return generic_json_response(
            success=True,
            status_code=201,
            message=ResponseMessageConstants.USER_CREATED,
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


@router.get("/users/teamsphere")
def list_teamsphere_users(
    search: str = Query(default="", max_length=255),
    page: int = Query(default=1, ge=1),
    role: str = Query(default="", max_length=50),
    status: str = Query(default="", max_length=20),
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = list_teamsphere_users_service(db, search, page, role, status)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.USERS_RETRIEVED,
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


@router.get("/users/non-teamsphere")
def list_non_teamsphere_users(
    search: str = Query(default="", max_length=255),
    page: int = Query(default=1, ge=1),
    role: str = Query(default="", max_length=50),
    status: str = Query(default="", max_length=20),
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = list_non_teamsphere_users_service(db, search, page, role, status)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.USERS_RETRIEVED,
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


@router.post("/users/admin")
def create_admin(
    payload: AdminCreatePayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = create_admin_service(db, payload)
        return generic_json_response(
            success=True,
            status_code=201,
            message=ResponseMessageConstants.ADMIN_CREATED,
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


@router.patch("/users/{user_id}")
def update_user(
    user_id: int,
    payload: UserUpdatePayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = update_user_service(
            db, user_id, payload, allow_hs_email_change=True
        )
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.USER_UPDATED,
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


@router.post("/external/users")
def create_external_user(
    payload: HomeUserCreatePayload,
    db: Session = Depends(get_db),
    _: bool = Depends(require_external_api_key),
):
    try:
        data = create_home_user_service(db, payload, from_teamsphere=True)
        return generic_json_response(
            success=True,
            status_code=201,
            message=ResponseMessageConstants.USER_CREATED,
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


@router.patch("/external/users/by-email/{email}")
@router.put("/external/users/by-email/{email}")
def update_external_user_by_email(
    email: str,
    payload: ExternalUserUpdatePayload,
    db: Session = Depends(get_db),
    _: bool = Depends(require_external_api_key),
):
    try:
        data = update_user_by_email_service(db, email, payload)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.USER_UPDATED,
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


@router.patch("/external/users/{user_id}")
@router.put("/external/users/{user_id}")
def update_external_user(
    user_id: int,
    payload: ExternalUserUpdatePayload,
    db: Session = Depends(get_db),
    _: bool = Depends(require_external_api_key),
):
    try:
        data = update_user_service(db, user_id, payload)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.USER_UPDATED,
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


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    actor: User = Depends(require_super_admin),
):
    try:
        data = delete_user_service(db, user_id, actor.id)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.USER_DELETED,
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


@router.get("/tools")
def list_tools(
    db: Session = Depends(get_db),
):
    try:
        data = list_tools_service(db)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.TOOLS_RETRIEVED,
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


@router.put("/tools/{tool_id}")
def replace_tool(
    tool_id: int,
    payload: ToolCreatePayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = replace_tool_service(db, tool_id, payload)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.TOOL_UPDATED,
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


@router.patch("/tools/{tool_id}")
def update_tool(
    tool_id: int,
    payload: ToolUpdatePayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = update_tool_service(db, tool_id, payload)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.TOOL_UPDATED,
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


@router.post("/tools")
def create_tool(
    payload: ToolCreatePayload,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = create_tool_service(db, payload)
        return generic_json_response(
            success=True,
            status_code=201,
            message=ResponseMessageConstants.TOOL_CREATED,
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


@router.delete("/tools/{tool_id}")
def delete_tool(
    tool_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(require_super_admin),
):
    try:
        data = delete_tool_service(db, tool_id)
        return generic_json_response(
            success=True,
            status_code=200,
            message=ResponseMessageConstants.TOOL_DELETED,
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


@router.post("/tools/media", status_code=201)
async def upload_tool_media(
    file: UploadFile = File(...),
    _: User = Depends(require_super_admin),
):
    media_ref = await upload_tool_image(file)
    return generic_json_response(
        success=True,
        status_code=201,
        message="Tool image uploaded",
        data={"object_ref": media_ref},
        error=None,
    )


@router.get("/tools/media/{filename}")
def get_tool_media(filename: str):
    content, content_type = download_tool_image(filename)
    return Response(
        content=content,
        media_type=content_type,
        headers={"Cache-Control": "public, max-age=300", "X-Content-Type-Options": "nosniff"},
    )


@router.post("/demo-requests")
def create_demo_request_route(
    payload: DemoRequestPayload,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    data = create_demo_request(db, payload)
    background_tasks.add_task(send_demo_request_notification, data)
    return generic_json_response(
        success=True,
        status_code=201,
        message="Demo request submitted",
        data=data,
        error=None,
    )
