import json

from fastapi.testclient import TestClient

from main import app
from core.database import get_db


class DummySession:
    def __init__(self):
        self.added = []
        self.committed = False

    def execute(self, *args, **kwargs):
        class Result:
            def all(self):
                return []

        return Result()

    def add(self, obj):
        self.added.append(obj)

    def commit(self):
        self.committed = True

    def rollback(self):
        pass


client = TestClient(app)


def override_get_db():
    return DummySession()


app.dependency_overrides[get_db] = override_get_db


def test_employee_import_accepts_json_file_upload():
    payload = [
        {
            "highspringEmail": "emp1@company.com",
            "email": "emp1@gmail.com",
            "firstName": "Jane",
            "lastName": "Doe",
            "ldap": "jd1",
            "role": "USER",
        }
    ]

    response = client.post(
        "/employees/import",
        files={"file": ("employees.json", json.dumps(payload), "application/json")},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["success"] is True
    assert body["data"]["created"] == 1


def test_employee_import_reports_missing_highspring_email_in_response():
    payload = [
        {
            "email": "missing@company.com",
            "firstName": "No",
            "lastName": "HsEmail",
        }
    ]

    response = client.post(
        "/employees/import",
        files={"file": ("employees.json", json.dumps(payload), "application/json")},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["data"]["created"] == 0
    assert body["data"]["skipped_missing_email"] == 1
    assert body["data"]["missing_highspring_emails"][0]["email"] == "missing@company.com"


def test_import_employees_skips_existing_google_email():
    from modules.data_upload.schemas import EmployeeImport
    from modules.data_upload.services import import_employees

    class ExistingGoogleEmailSession:
        def __init__(self):
            self.added = []
            self.committed = False

        def execute(self, *args, **kwargs):
            class Result:
                def all(self):
                    return [("old@company.com", "merugumalas@google.com", None)]

            return Result()

        def add(self, obj):
            self.added.append(obj)

        def commit(self):
            self.committed = True

        def rollback(self):
            pass

    employees = [
        EmployeeImport.model_validate({
            "highspringEmail": "merugumalas@highspring.in",
            "email": "merugumalas@google.com",
            "firstName": "Merugumala",
        }),
        EmployeeImport.model_validate({
            "highspringEmail": "new@company.com",
            "email": "new@gmail.com",
            "firstName": "New",
        }),
    ]

    session = ExistingGoogleEmailSession()
    result = import_employees(session, employees)

    assert result.created == 1
    assert result.skipped == 1
    assert len(session.added) == 1
    assert session.added[0].hs_email_id == "new@company.com"
    assert session.committed is True


def test_import_employees_skips_existing_ldap():
    from modules.data_upload.schemas import EmployeeImport
    from modules.data_upload.services import import_employees

    class ExistingLdapSession:
        def __init__(self):
            self.added = []
            self.committed = False

        def execute(self, *args, **kwargs):
            class Result:
                def all(self):
                    return [("old@company.com", None, "merugumalas")]

            return Result()

        def add(self, obj):
            self.added.append(obj)

        def commit(self):
            self.committed = True

        def rollback(self):
            pass

    employees = [
        EmployeeImport.model_validate({
            "highspringEmail": "merugumalas@highspring.in",
            "email": "merugumalas@google.com",
            "ldap": "merugumalas",
            "firstName": "Merugumala",
        }),
        EmployeeImport.model_validate({
            "highspringEmail": "new@company.com",
            "email": "new@gmail.com",
            "ldap": "newuser",
            "firstName": "New",
        }),
    ]

    session = ExistingLdapSession()
    result = import_employees(session, employees)

    assert result.created == 1
    assert result.skipped == 1
    assert len(session.added) == 1
    assert session.added[0].hs_email_id == "new@company.com"
    assert session.committed is True


def test_import_employees_reports_missing_highspring_emails():
    from modules.data_upload.schemas import EmployeeImport
    from modules.data_upload.services import import_employees

    class EmptySession:
        def __init__(self):
            self.added = []

        def execute(self, *args, **kwargs):
            class Result:
                def all(self):
                    return []

            return Result()

        def add(self, obj):
            self.added.append(obj)

        def commit(self):
            pass

        def rollback(self):
            pass

    employees = [
        EmployeeImport.model_validate({
            "email": "missing@company.com",
            "firstName": "No",
            "lastName": "HsEmail",
        }),
        EmployeeImport.model_validate({
            "highspringEmail": "present@company.com",
            "email": "present@gmail.com",
            "firstName": "Yes",
        }),
    ]

    result = import_employees(EmptySession(), employees)

    assert result.created == 1
    assert result.skipped_missing_email == 1
    assert len(result.missing_highspring_emails) == 1
    assert result.missing_highspring_emails[0].email == "missing@company.com"
    assert result.missing_highspring_emails[0].first_name == "No"
