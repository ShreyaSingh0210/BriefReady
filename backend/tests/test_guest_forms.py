from fastapi.testclient import TestClient

from app.main import app
from app.routes import guest_forms, private


def test_guest_form_lifecycle(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///" + str(tmp_path / "forms.db"))
    monkeypatch.setattr(private, "local", tmp_path)
    private.engine.cache_clear()
    private.box.cache_clear()
    headers = {"X-BriefReady": "1"}
    guest = TestClient(app, headers=headers)
    client = TestClient(app, headers=headers)
    forms = "/api/private/guest-forms"
    portal = "/api/private/guest-client"
    source = {"client": "Studio", "source": "A poster for a boatyard"}
    form = guest.post(forms, json={"action": "preview", **source}).json()["form"]
    assert form["designMode"] == "theme"
    labels = [q["label"] for q in form["questions"]]
    approved = guest.post(
        forms, json={"action": "approve", "labels": labels, **source}
    ).json()["items"][0]
    assert not approved["token"]
    release = {"action": "release", "id": approved["id"]}
    assert client.post(forms, json=release).status_code == 403
    item = guest.post(forms, json=release).json()["items"][0]
    token = item["token"]
    assert token
    assert client.post(forms, json={"action": "list"}).json()["items"] == []
    opening = {"action": "open", "token": token}
    assert client.post(portal, json=opening).json()["form"] == form
    assert (
        client.post(portal, json={"action": "submit", "token": token}).status_code
        == 422
    )
    monkeypatch.setattr(guest_forms, "now", lambda: item["expires"] + 1)
    assert client.post(portal, json=opening).status_code == 403
    assert guest.post(forms, json={"action": "list"}).json()["items"] == []
    private.engine.cache_clear()
    private.box.cache_clear()
