from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    testing_session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = testing_session()
        try:
            yield db
        finally:
            db.close()

    monkeypatch.setattr("app.main.UPLOAD_DIR", tmp_path)
    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        registered = test_client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "secure123",
            },
        )
        test_client.headers.update(
            {"Authorization": f"Bearer {registered.json()['token']}"}
        )
        yield test_client
    app.dependency_overrides.clear()


def test_health(client: TestClient):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "sqlite"}


def test_upload_list_message_and_delete(client: TestClient):
    upload = client.post(
        "/api/documents",
        files={"file": ("research.pdf", b"%PDF-1.7\nsample", "application/pdf")},
    )
    assert upload.status_code == 201
    document = upload.json()
    assert document["original_name"] == "research.pdf"

    listed = client.get("/api/documents")
    assert listed.status_code == 200
    assert listed.json()[0]["id"] == document["id"]

    message = client.post(
        f"/api/documents/{document['id']}/messages",
        json={"role": "user", "content": "What is the main idea?"},
    )
    assert message.status_code == 201

    messages = client.get(f"/api/documents/{document['id']}/messages")
    assert messages.status_code == 200
    assert messages.json()[0]["content"] == "What is the main idea?"

    deleted = client.delete(f"/api/documents/{document['id']}")
    assert deleted.status_code == 204
    assert client.get(f"/api/documents/{document['id']}").status_code == 404


def test_rejects_non_pdf(client: TestClient):
    response = client.post(
        "/api/documents",
        files={"file": ("notes.txt", b"not a pdf", "text/plain")},
    )
    assert response.status_code == 415


def test_document_chat_calls_ollama_and_saves_history(
    client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
):
    upload = client.post(
        "/api/documents",
        files={"file": ("research.pdf", b"%PDF-1.7\nsample", "application/pdf")},
    )
    document_id = upload.json()["id"]

    captured = {}

    class MockResponse:
        def raise_for_status(self):
            return None

        def json(self):
            return {"message": {"content": "The document discusses local PDF intelligence."}}

    def mock_post(url, **kwargs):
        captured["url"] = url
        captured["kwargs"] = kwargs
        return MockResponse()

    monkeypatch.setattr("app.main.httpx.post", mock_post)

    chat = client.post(
        f"/api/documents/{document_id}/chat",
        json={"question": "What does the document discuss?"},
    )

    assert chat.status_code == 200
    assert chat.json()["answer"] == "The document discusses local PDF intelligence."
    assert captured["url"].endswith("/api/chat")
    assert captured["kwargs"]["json"]["model"] == "qwen2.5:3b"

    messages = client.get(f"/api/documents/{document_id}/messages")
    assert messages.status_code == 200
    assert [message["role"] for message in messages.json()] == ["user", "assistant"]


def test_register_login_session_logout_and_logs(client: TestClient):
    registered = client.post(
        "/api/auth/register",
        json={
            "name": "Alex Morgan",
            "email": "alex@example.com",
            "password": "secure123",
        },
    )
    assert registered.status_code == 201
    session = registered.json()
    assert session["user"]["email"] == "alex@example.com"

    headers = {"Authorization": f"Bearer {session['token']}"}
    me = client.get("/api/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["name"] == "Alex Morgan"

    logs = client.get("/api/auth/logs", headers=headers)
    assert logs.status_code == 200
    assert logs.json()[0]["event"] == "register_success"

    logged_out = client.post("/api/auth/logout", headers=headers)
    assert logged_out.status_code == 204
    assert client.get("/api/auth/me", headers=headers).status_code == 401


def test_documents_are_isolated_by_user(client: TestClient):
    upload = client.post(
        "/api/documents",
        files={"file": ("private.pdf", b"%PDF-1.7\nprivate", "application/pdf")},
    )
    assert upload.status_code == 201
    document_id = upload.json()["id"]

    second = client.post(
        "/api/auth/register",
        json={
            "name": "Second User",
            "email": "second@example.com",
            "password": "secure123",
        },
        headers={},
    )
    second_token = second.json()["token"]
    second_headers = {"Authorization": f"Bearer {second_token}"}

    assert client.get("/api/documents", headers=second_headers).json() == []
    assert client.get(
        f"/api/documents/{document_id}",
        headers=second_headers,
    ).status_code == 404
