"""A null character (\\0) in an address, search or form is refused with 422, never a 500.

Postgres refuses such text with error 22021; the fake database here raises that same error."""

from unittest.mock import AsyncMock

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.exc import DBAPIError

from app.core.database import get_db
from app.main import app


class DriverError(Exception):
    def __init__(self, sqlstate: str):
        super().__init__(f"database error {sqlstate}")
        self.sqlstate = sqlstate


def _database_refusing(sqlstate: str) -> None:
    error = DBAPIError("SELECT ...", {}, DriverError(sqlstate))
    db = AsyncMock()
    db.execute.side_effect = error
    db.scalar.side_effect = error
    db.get.side_effect = error
    app.dependency_overrides[get_db] = lambda: db


@pytest.fixture(autouse=True)
def forget_fake_db():
    yield
    app.dependency_overrides.pop(get_db, None)


NULL_IN_ADDRESS_OR_SEARCH = [
    "/api/v1/treatments/%00",
    "/api/v1/stories/%00",
    "/api/v1/blog/%00",
    "/api/v1/pages/%00",
    "/api/v1/blog?q=%00",
    "/api/v1/blog?category=%00",
    "/api/v1/stories?treatment=%00",
]


@pytest.mark.parametrize("path", NULL_IN_ADDRESS_OR_SEARCH)
def test_a_null_character_in_an_address_or_search_is_refused(path):
    _database_refusing("22021")
    res = TestClient(app, raise_server_exceptions=False).get(path)
    assert res.status_code in (404, 422), res.text
    assert "null character" in res.text


def test_a_null_character_in_form_text_is_refused():
    _database_refusing("22021")
    res = TestClient(app, raise_server_exceptions=False).post(
        "/api/v1/enquiries",
        json={
            "name": "Asha Rao",
            "phone": "9876543210",
            "email": "asha@example.com",
            "message": "hello\u0000there",
            "consent_given_at": "2026-11-28T10:00:00Z",
        },
    )
    assert res.status_code == 422
    assert "null character" in res.text


def test_other_database_errors_stay_server_errors():
    _database_refusing("XX000")  # an internal database failure
    res = TestClient(app, raise_server_exceptions=False).get("/api/v1/treatments/ivf")
    assert res.status_code == 500
