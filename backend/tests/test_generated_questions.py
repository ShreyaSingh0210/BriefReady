from fastapi.testclient import TestClient

from app.main import app
from app.routes import guest_forms, private


def test_model_questions_survive_guest_release(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///" + str(tmp_path / "ai.db"))
    monkeypatch.setattr(private, "local", tmp_path)
    private.engine.cache_clear()
    private.box.cache_clear()
    monkeypatch.setattr(guest_forms.settings, "llm_mode", "live")
    calls = []

    async def model(prompt, text, schema, context):
        calls.append((text, context))
        return schema(
            questions=[
                "Which kiln should we calibrate?",
                "Which clay bodies do you use?",
                "What firing cones are required?",
                "What is the acceptable temperature variation?",
                "When should we test the kiln?",
            ]
        )

    monkeypatch.setattr(guest_forms, "generate", model)
    owner = TestClient(app, headers={"X-BriefReady": "1"})
    source = {
        "source": "Calibrate our pottery kiln. Email test@example.org",
        "client": "Blue Clay",
    }
    endpoint = "/api/private/generate-questions"
    forms = "/api/private/guest-forms"
    assert owner.post(endpoint, json=source).status_code == 422
    form = owner.post(endpoint, json={**source, "consent": True}).json()["form"]
    assert form["generated"] and len(calls) == 1
    assert (
        "test@example.org" not in calls[0][0] and calls[0][1]["business"] == "Blue Clay"
    )
    labels = [q["label"] for q in form["questions"]]
    labels[0] = "Which kiln model do you have?"
    saved = owner.post(
        forms, json={**source, "generated": True, "action": "approve", "labels": labels}
    ).json()
    invitation = owner.post(
        forms, json={"action": "release", "id": saved["created"]}
    ).json()["items"][0]
    client = TestClient(app, headers={"X-BriefReady": "1"})
    opened = client.post(
        "/api/private/guest-client",
        json={"action": "open", "token": invitation["token"]},
    ).json()["form"]
    assert [q["label"] for q in opened["questions"]] == labels
    assert len(calls) == 1
    private.engine().dispose()
    private.engine.cache_clear()
    private.box.cache_clear()
