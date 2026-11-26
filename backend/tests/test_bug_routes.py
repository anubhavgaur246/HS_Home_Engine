import json
import unittest

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from core.database import Base
from modules.auth.services import create_access_token
from modules.bugs.models import Bugs
from modules.bugs.routes import create_bug, list_bugs, update_bug
from modules.bugs.schemas import BugCreatePayload, BugUpdatePayload
from modules.users.models import Bugs as UsersModuleBugs, User
from modules.users.services import require_authenticated_user
from shared.enums import RoleType


class BugModuleTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine, tables=[Bugs.__table__])
        self.db = sessionmaker(bind=self.engine)()

    def tearDown(self):
        self.db.close()

    def test_bugs_model_is_moved_and_reexported(self):
        self.assertIs(UsersModuleBugs, Bugs)

    def test_create_and_list_bug_routes(self):
        payload = BugCreatePayload(
            requestor_email="tester@example.com",
            subject="Bugs screen is empty",
            issue_details="GET /bugs returned no rows.",
            tool="HAT",
            severity="Blocker",
            status="open",
        )
        created = json.loads(create_bug(payload, self.db, _user=None).body)
        self.assertTrue(created["success"])
        self.assertEqual(created["status_code"], 201)
        self.assertEqual(created["data"]["title"], "Bugs screen is empty")
        self.assertEqual(created["data"]["severity"], "Blocker")

        listed = json.loads(list_bugs(self.db, _admin=None).body)
        self.assertTrue(listed["success"])
        self.assertEqual(listed["status_code"], 200)
        self.assertEqual(len(listed["data"]), 1)
        self.assertEqual(listed["data"][0]["reporter"], "tester@example.com")

    def test_update_bug_route(self):
        payload = BugCreatePayload(subject="Export is broken")
        created = json.loads(create_bug(payload, self.db, _user=None).body)
        bug_id = int(created["data"]["id"].replace("BUG-", ""))

        updated = json.loads(
            update_bug(
                bug_id,
                BugUpdatePayload(status="resolved", severity="Low"),
                self.db,
                _admin=None,
            ).body
        )
        self.assertTrue(updated["success"])
        self.assertEqual(updated["status_code"], 200)
        self.assertEqual(updated["data"]["status"], "resolved")
        self.assertEqual(updated["data"]["severity"], "Low")

        missing = json.loads(
            update_bug(bug_id + 1, BugUpdatePayload(status="open"), self.db, _admin=None).body
        )
        self.assertFalse(missing["success"])
        self.assertEqual(missing["status_code"], 404)

    def test_bug_update_requires_a_field(self):
        with self.assertRaises(ValidationError):
            BugUpdatePayload()

    def test_authenticated_user_dependency_accepts_regular_users(self):
        user = User(id=7, hs_email_id="user@example.com", role=RoleType.USER)
        token = create_access_token(user)
        allowed = require_authenticated_user(
            HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
        )
        self.assertEqual(allowed.id, 7)

        reset_token = create_access_token(user, reset_password=True)
        with self.assertRaises(HTTPException) as ctx:
            require_authenticated_user(
                HTTPAuthorizationCredentials(scheme="Bearer", credentials=reset_token)
            )
        self.assertEqual(ctx.exception.status_code, 403)


if __name__ == "__main__":
    unittest.main()
