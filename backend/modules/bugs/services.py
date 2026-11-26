from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Bugs
from .schemas import BugCreatePayload, BugUpdatePayload


def serialize_bug(bug: Bugs) -> dict:
    created_at = bug.created_at.date().isoformat() if bug.created_at else ""
    return {
        "id": f"BUG-{bug.id}",
        "tool": bug.tool or "Hub",
        "title": bug.subject or "",
        "reporter": bug.requestor_email or "",
        "severity": bug.severity or "Medium",
        "status": bug.status or "open",
        "date": created_at,
        "desc": bug.issue_details or "",
    }


def list_bugs_service(db: Session) -> list[dict]:
    bugs = db.scalars(
        select(Bugs)
        .where(Bugs.deleted_at.is_(None))
        .order_by(Bugs.created_at.desc(), Bugs.id.desc())
    ).all()
    return [serialize_bug(bug) for bug in bugs]


def create_bug_service(db: Session, payload: BugCreatePayload) -> dict:
    bug = Bugs(
        requestor_email=payload.requestor_email,
        subject=payload.subject,
        issue_details=payload.issue_details,
        tool=payload.tool or "Hub",
        severity=payload.severity,
        status=payload.status,
    )
    db.add(bug)
    db.commit()
    db.refresh(bug)
    return serialize_bug(bug)


def update_bug_service(db: Session, bug_id: int, payload: BugUpdatePayload) -> dict:
    bug = db.scalar(
        select(Bugs).where(Bugs.id == bug_id, Bugs.deleted_at.is_(None))
    )
    if not bug:
        raise HTTPException(status_code=404, detail="Bug not found")

    if payload.severity is not None:
        bug.severity = payload.severity
    if payload.status is not None:
        bug.status = payload.status

    db.commit()
    db.refresh(bug)
    return serialize_bug(bug)
