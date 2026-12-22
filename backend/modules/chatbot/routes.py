from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from core.database import get_db
from shared.utils import generic_json_response

from .schemas import ChatbotQueryRequest
from .services import (
    get_faq_list,
    get_tools_list,
    handle_query,
)

router = APIRouter(prefix="/chatbot")


@router.get("/faqs")
def list_faqs():
    data = get_faq_list()
    return generic_json_response(True, 200, "FAQs retrieved", data, None)


@router.get("/tools")
def list_tools(db: Session = Depends(get_db)):
    data = get_tools_list(db)
    return generic_json_response(True, 200, "Tools retrieved", data, None)


@router.post("/query")
def query_chatbot(payload: ChatbotQueryRequest, db: Session = Depends(get_db)):
    try:
        data = handle_query(db, payload.tool_id, payload.faq_type)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return generic_json_response(True, 200, "Query processed", data, None)
