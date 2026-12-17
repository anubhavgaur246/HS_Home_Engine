import logging

from fastapi import HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from core.security import hash_password
from modules.users.models import User

from .schemas import EmployeeImport, EmployeeImportResult

logger = logging.getLogger(__name__)

TEMPORARY_PASSWORD = "temporary_password"


def import_employees(db: Session, employees: list[EmployeeImport]) -> EmployeeImportResult:
    incoming_highspring_emails = {
        employee.highspring_email.strip().lower()
        for employee in employees
        if employee.highspring_email and employee.highspring_email.strip()
    }
    incoming_google_emails = {
        employee.email.strip().lower()
        for employee in employees
        if employee.email and employee.email.strip()
    }
    incoming_ldaps = {
        employee.ldap.strip().lower()
        for employee in employees
        if employee.ldap and employee.ldap.strip()
    }

    conditions = []
    if incoming_highspring_emails:
        conditions.append(func.lower(User.hs_email_id).in_(incoming_highspring_emails))
    if incoming_google_emails:
        conditions.append(func.lower(User.google_email).in_(incoming_google_emails))
    if incoming_ldaps:
        conditions.append(func.lower(User.ldap).in_(incoming_ldaps))

    existing_highspring_emails = set()
    existing_google_emails = set()
    existing_ldaps = set()
    if conditions:
        rows = db.execute(
            select(User.hs_email_id, User.google_email, User.ldap).where(or_(*conditions))
        ).all()
        for hs_email, google_email, ldap in rows:
            if hs_email:
                existing_highspring_emails.add(hs_email.strip().lower())
            if google_email:
                existing_google_emails.add(google_email.strip().lower())
            if ldap:
                existing_ldaps.add(ldap.strip().lower())

    created = 0
    skipped = 0
    skipped_missing_email = 0
    missing_highspring_emails = []
    seen_highspring_emails = set()
    seen_google_emails = set()
    seen_ldaps = set()

    for employee in employees:
        highspring_email = (employee.highspring_email or "").strip().lower()
        if not highspring_email:
            missing_highspring_emails.append(
                {
                    "email": employee.email,
                    "firstName": employee.first_name,
                    "lastName": employee.last_name,
                    "ldap": employee.ldap,
                }
            )
            skipped_missing_email += 1
            continue

        google_email = employee.email.strip() if employee.email else None
        ldap = employee.ldap.strip() if employee.ldap else None

        if (
            highspring_email in existing_highspring_emails
            or highspring_email in seen_highspring_emails
        ):
            skipped += 1
            continue

        if google_email and (
            google_email.lower() in existing_google_emails
            or google_email.lower() in seen_google_emails
        ):
            skipped += 1
            continue

        if ldap and (
            ldap.lower() in existing_ldaps or ldap.lower() in seen_ldaps
        ):
            skipped += 1
            continue

        seen_highspring_emails.add(highspring_email)
        if google_email:
            seen_google_emails.add(google_email.lower())
        if ldap:
            seen_ldaps.add(ldap.lower())

        db.add(
            User(
                hs_email_id=highspring_email,
                google_email=google_email,
                ldap=ldap,
                password=hash_password(TEMPORARY_PASSWORD),
                first_name=employee.first_name,
                last_name=employee.last_name,
                level=employee.level,
                team=employee.team,
                programme_name=employee.programme_name,
                projectname=employee.projectname,
                manager=employee.manager,
                lead=employee.lead,
                from_teamsphere=True,
                role=employee.role,
                is_password_reset_required=True,
            )
        )
        created += 1

    if missing_highspring_emails:
        logger.warning(
            "Employee import skipped rows missing a highspring email: %s",
            missing_highspring_emails,
        )

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Employee import failed: duplicate email or LDAP entry",
        )

    return EmployeeImportResult(
        created=created,
        skipped=skipped,
        skipped_missing_email=skipped_missing_email,
        missing_highspring_emails=missing_highspring_emails,
    )