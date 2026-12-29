import pytest
from fastapi.testclient import TestClient

from app.discovery import questionnaire
from app.main import app
from app.routes import private

CASES = [
    ("YouTube Video Editing", "retention"),
    ("Instagram Reels Editing", "vertical clips"),
    ("Promotional Video Creation", "opening demonstrate"),
    ("Cinematic Wedding Video Editing", "vows"),
    ("Podcast Editing", "audio tracks"),
    ("Instagram Advertisement Creation", "Instagram placements"),
    ("Facebook Advertisement Creation", "Messenger"),
    ("Mobile App Video Advertisement", "app screens"),
    ("Google Ads Campaign Creation", "keywords"),
    ("Restaurant Advertisement Creation", "signature dish"),
    ("Social Media Content Creation", "content pillars"),
    ("Technology Blog Writing", "sources"),
    ("YouTube Script Writing", "narration"),
    ("Product Description Writing", "variants"),
    ("Clothing Brand Logo Design", "embroidery"),
    ("College Event Poster Design", "registration deadline"),
    ("Startup Brand Identity Design", "early adopters"),
    ("Social Media Management", "escalates complaints"),
    ("Search Engine Optimization (SEO)", "organic traffic"),
    ("Product Launch Marketing Campaign", "pre-orders"),
    ("AI Chatbot Development", "hand a conversation"),
    ("Business Invoice Automation", "duplicate"),
    ("Interactive Sales Dashboard Development", "refunds"),
    ("Viral and Professional Video Editing", "watch-time"),
    ("Customer-Generating Advertisement", "conversion"),
    ("Instagram Page Enhancement", "bio"),
    ("Unique Brand Design", "competitor"),
    ("Online Business Growth", "lose customers"),
    ("Modern Website Development", "domain"),
    ("Intelligent AI System Development", "accuracy"),
]


@pytest.mark.parametrize("task,keyword", CASES)
def test_work_links(task, keyword, tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///" + str(tmp_path / "work.db"))
    monkeypatch.setattr(private, "local", tmp_path)
    private.engine.cache_clear()
    private.box.cache_clear()
    headers = {"X-BriefReady": "1"}
    owner = TestClient(app, headers=headers)
    client = TestClient(app, headers=headers)
    path = "/api/private/guest-forms"
    portal = "/api/private/guest-client"
    source = {"client": "North Pier", "source": task + " for North Pier"}
    form = owner.post(path, json={"action": "preview", **source}).json()["form"]
    questions = form["questions"]
    labels = [q["label"] for q in questions]
    assert keyword in " ".join(labels)
    assert {"budget", "timeline", "audience", "success"} <= {q["id"] for q in questions}
    assert len(set(labels)) == len(questions) <= 38
    assert form["designMode"] == ("website" if "Website" in task else "theme")
    approval = owner.post(
        path, json={"action": "approve", "labels": labels, **source}
    ).json()
    result = owner.post(
        path, json={"action": "release", "id": approval["created"]}
    ).json()["items"][0]
    opening = {"action": "open", "token": result["token"]}
    assert client.post(portal, json=opening).json()["form"] == form
    answers = {q["id"]: (q["options"] or ["Test answer"])[0] for q in questions}
    assert client.post(
        portal, json={**opening, "action": "submit", "answers": answers}
    ).json()["received"]
    assert client.post(portal, json=opening).status_code == 403

    # Exercise the separate signed-in approval, release and verification path.
    def post(route, action, **fields):
        response = owner.post(
            "/api/private/" + route, json={"action": action, **fields}
        )
        assert response.status_code == 200, response.text
        return response.json()

    monkeypatch.setattr(private, "production", False)
    delivered = []
    monkeypatch.setattr(
        private, "deliver", lambda address, code: delivered.append(code) or "sent"
    )
    post("auth", "register", username="qa_user", password="local test password")
    post("workspace", "profile", title="Studio", name="Alex")
    pid = post(
        "workspace",
        "create",
        title=task,
        client="North Pier",
        text=source["source"],
        email="qa@example.org",
    )["id"]
    draft = post("studio", "load", id=pid)
    content = draft["content"]
    version = post("studio", "save", id=pid, version=draft["version"], content=content)[
        "version"
    ]
    approved = post("studio", "approve", id=pid, version=version, content=content)
    post(
        "studio",
        "release",
        id=pid,
        version=version,
        recipient=draft["recipient"],
        message=approved["message"],
        mode="manual",
    )
    token = approved["token"]
    post("client", "challenge", token=token)
    private_form = post("client", "verify", token=token, code=delivered.pop())["form"]
    assert keyword in " ".join(q["label"] for q in private_form["questions"])
    private.engine().dispose()
    private.engine.cache_clear()
    private.box.cache_clear()


def test_context():
    qs = questionnaire(
        "General business",
        "Edit a 30-second video for our marine repair workshop. Budget is USD 500. Deliver by June 30.",
    )["questions"]
    assert not {"budget", "timeline"} & {q["id"] for q in qs}
    labels = " ".join(q["label"] for q in qs)
    assert "marine repair workshop" in labels.lower() and "runtime" not in labels
    assert "raw footage" in labels
    assert "booking" not in labels
    for text, kind in [
        ("YouTube video editing for an AI startup", "video"),
        ("A poster for our chatbot launch", "poster"),
        ("A logo for our video production company", "logo"),
        ("Translation for a marine biology lab", "general"),
    ]:
        form = questionnaire("General business", text, "North Pier")
        assert any(q["id"] == kind + "_0" for q in form["questions"])


def test_sector_changes_same_service():
    def questions(client):
        return " ".join(
            q["label"]
            for q in questionnaire(
                "General business", "We need Instagram reels", client
            )["questions"]
        )

    assert "patient footage" in questions("Harbour Dental Clinic")
    assert "baking process" in questions("Harbour Bakery")
    assert "patient footage" not in questions("Harbour Bakery")
