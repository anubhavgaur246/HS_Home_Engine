import json
import unittest
from datetime import datetime, timezone

from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker

from core.database import Base
from modules.users import routes as user_routes
from modules.users.models import User
from modules.users.schemas import UserUpdatePayload
from shared.enums import RoleType


class UserListSearchTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite://")
        Base.metadata.create_all(self.engine, tables=[User.__table__])
        self.db = sessionmaker(bind=self.engine)()
        self.db.add_all(
            [
                User(
                    hs_email_id="manual@example.com",
                    password="pw",
                    first_name="Manual",
                    last_name="Tester",
                    ldap="MANUAL1",
                    level="L4",
                    projectname="Atlas",
                    role=RoleType.USER,
                    from_teamsphere=False,
                ),
                User(
                    hs_email_id="other@example.com",
                    password="pw",
                    first_name="Other",
                    last_name="Person",
                    ldap="OTHER1",
                    level="L2",
                    projectname="Orion",
                    role=RoleType.MANAGER,
                    from_teamsphere=False,
                ),
                User(
                    hs_email_id="inactive@example.com",
                    password="pw",
                    first_name="Retired",
                    last_name="Member",
                    ldap="OLD1",
                    level="L1",
                    projectname="Legacy",
                    role=RoleType.USER,
                    from_teamsphere=False,
                    deleted_at=datetime(2024, 1, 1, tzinfo=timezone.utc),
                ),
                User(
                    hs_email_id="team@example.com",
                    password="pw",
                    first_name="Team",
                    last_name="Member",
                    ldap="TEAM1",
                    level="L3",
                    projectname="Atlas",
                    role=RoleType.LEAD,
                    from_teamsphere=True,
                ),
            ]
        )
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def list_other(self, search="", role="", status=""):
        response = user_routes.list_non_teamsphere_users(
            search=search, role=role, status=status, db=self.db, _=None
        )
        return json.loads(response.body)

    def list_teamsphere(self, search="", page=1, role="", status=""):
        response = user_routes.list_teamsphere_users(
            search=search, page=page, role=role, status=status, db=self.db, _=None
        )
        return json.loads(response.body)

    def test_non_teamsphere_route_applies_search(self):
        body = self.list_other(search="MANUAL1")

        self.assertTrue(body["success"])
        self.assertEqual(body["data"]["total"], 1)
        self.assertEqual(body["data"]["users"][0]["hs_email_id"], "manual@example.com")

    def test_search_matches_displayed_fields(self):
        for search in ("atlas", "Manual Tester"):
            with self.subTest(search=search):
                body = self.list_other(search=search)
                self.assertEqual(body["data"]["total"], 1)
                self.assertEqual(body["data"]["users"][0]["hs_email_id"], "manual@example.com")

    def test_search_does_not_match_role(self):
        for search in ("Manager", "Employee"):
            with self.subTest(search=search):
                body = self.list_other(search=search)
                self.assertEqual(body["data"]["total"], 0)

    def test_role_dropdown_filter_is_applied(self):
        body = self.list_other(role="MANAGER")

        self.assertTrue(body["success"])
        self.assertEqual(body["data"]["total"], 1)
        self.assertEqual(body["data"]["users"][0]["hs_email_id"], "other@example.com")

    def test_status_dropdown_filter_is_applied(self):
        inactive_body = self.list_other(status="Inactive")
        active_body = self.list_other(status="Active")

        self.assertEqual(inactive_body["data"]["total"], 1)
        self.assertEqual(inactive_body["data"]["users"][0]["hs_email_id"], "inactive@example.com")
        self.assertEqual(active_body["data"]["total"], 2)

    def test_teamsphere_route_applies_search(self):
        body = self.list_teamsphere(search="TEAM1")

        self.assertTrue(body["success"])
        self.assertEqual(body["data"]["total"], 1)
        self.assertEqual(body["data"]["users"][0]["hs_email_id"], "team@example.com")

    def test_patch_status_marks_user_inactive_and_active(self):
        user = self.db.scalar(select(User).where(User.hs_email_id == "manual@example.com"))

        inactive = user_routes.update_user(
            user_id=user.id,
            payload=UserUpdatePayload(status="Inactive"),
            db=self.db,
            _=None,
        )
        inactive_body = json.loads(inactive.body)
        self.assertTrue(inactive_body["success"])
        self.assertEqual(inactive_body["data"]["status"], "Inactive")

        active = user_routes.update_user(
            user_id=user.id,
            payload=UserUpdatePayload(status="Active"),
            db=self.db,
            _=None,
        )
        active_body = json.loads(active.body)
        self.assertTrue(active_body["success"])
        self.assertEqual(active_body["data"]["status"], "Active")

    def test_ldap_is_serialized_from_database_only(self):
        body = self.list_other(search="manual@example.com")
        self.assertEqual(body["data"]["users"][0]["ldap"], "MANUAL1")


if __name__ == "__main__":
    unittest.main()
