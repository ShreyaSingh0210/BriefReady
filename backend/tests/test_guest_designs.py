import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes import analyze


@pytest.mark.parametrize(
    "message,mode",
    [
        ("I need a website for a marine salvage team", "website"),
        (
            "I need a logo for my solar business. Use the website for reference.",
            "theme",
        ),
        ("We need packaging for a precision laboratory", "theme"),
    ],
)
def test_public_preview(message, mode, monkeypatch):
    async def forbidden(*args, **kwargs):
        pytest.fail("No consent for AI")

    monkeypatch.setattr(analyze, "generate", forbidden)
    client = TestClient(app)
    res = client.post("/api/guest/designs", json={"client_request": message})
    assert res.status_code == 200
    assert not res.cookies
    assert res.json()["designMode"] == mode
    assert len(res.json()["concepts"]) == 3
    assert set(res.json()) == {"industry", "designMode", "concepts"}


def test_guest_design_validation(monkeypatch):
    client = TestClient(app)
    monkeypatch.setattr(analyze.settings, "llm_mode", "demo")
    for data, status in [
        ({"client_request": " "}, 422),
        ({"client_request": "test", "industry": "private@example.org"}, 422),
        ({"client_request": "x" * (analyze.settings.max_request_length + 1)}, 413),
        ({"client_request": "test", "consent": True}, 409),
    ]:
        assert client.post("/api/guest/designs", json=data).status_code == status


def test_live_guest_designs(monkeypatch):
    monkeypatch.setattr(analyze.settings, "llm_mode", "live")
    args = {
        "industry": "Ocean robotics",
        "client_request": "Design a logo for our workshop. Contact fake@example.org",
    }
    client = TestClient(app)
    original = client.post("/api/guest/designs", json=args).json()
    assert original["concepts"][0]["business"] == "Ocean robotics"

    async def fake(prompt, text, schema, context):
        assert "visual brand themes" in prompt
        assert "fake@example.org" not in text
        assert context["industry"] == "Ocean robotics"
        return schema(concepts=original["concepts"])

    monkeypatch.setattr(analyze, "generate", fake)
    result = client.post("/api/guest/designs", json={**args, "consent": True})
    assert result.json() == original
