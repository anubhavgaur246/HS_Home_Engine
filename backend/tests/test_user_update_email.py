from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from modules.users.schemas import UserUpdatePayload
from modules.users.services import update_user_service
from shared.enums import RoleType


class FakeSession:
    def __init__(self, user):
        self.user = user
        self.committed = False

    def get(self, model, user_id):
        return self.user if user_id == self.user.id else None

    def commit(self):
        self.committed = True

    def refresh(self, user):
        pass


def make_user():
    return SimpleNamespace(
        id=1,
        first_name="Test",
        last_name="User",
        hs_email_id="old@highspring.in",
        ldap=None,
        role=RoleType.USER,
        level=None,
        team=None,
        programme_name=None,
        projectname=None,
        manager=None,
        lead=None,
        from_teamsphere=True,
        deleted_at=None,
        created_at=None,
    )


def test_super_admin_update_can_change_highspring_email():
    user = make_user()
    db = FakeSession(user)
    payload = UserUpdatePayload(hs_email_id="new@highspring.in")

    result = update_user_service(db, user.id, payload, allow_hs_email_change=True)

    assert result["hs_email_id"] == "new@highspring.in"
    assert user.hs_email_id == "new@highspring.in"
    assert db.committed is True


def test_email_change_remains_restricted_by_default():
    user = make_user()
    db = FakeSession(user)
    payload = UserUpdatePayload(hs_email_id="new@highspring.in")

    with pytest.raises(HTTPException) as exc_info:
        update_user_service(db, user.id, payload)

    assert exc_info.value.status_code == 400
    assert user.hs_email_id == "old@highspring.in"
    assert db.committed is False
