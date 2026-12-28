import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.routes import private


@pytest.fixture()
def workspace(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "sqlite:///" + str(tmp_path / "unit.db"))
    monkeypatch.delenv("GOOGLE_MAIL_URL", raising=False)
    monkeypatch.delenv("SMTP_HOST", raising=False)
    monkeypatch.delenv("BREVO_API_KEY", raising=False)
    monkeypatch.setattr(private, "local", tmp_path)
    private.engine.cache_clear()
    private.box.cache_clear()
    client = TestClient(app, headers={"X-BriefReady": "1"})

    def post(action, path="workspace", status=200, **values):
        response = client.post(
            "/api/private/" + path, json=dict(action=action, **values)
        )
        assert response.status_code == status, response.text
        return response.json()

    post.client = client

    def code():
        return (tmp_path / "latest-code.txt").read_text()

    def register(email):
        post("register", "auth", email=email)
        post(
            "register",
            "auth",
            email=email,
            code=code(),
            password="a test password",
            name="Alex",
        )
        post("profile", title="Studio", name="Alex")

    register("owner@example.com")
    pid = post(
        "create",
        title="Cake shop",
        text="Bakery cakes",
        client="Baker",
        email="baker@example.com",
    )["id"]
    yield post, pid, register, code
    private.engine().dispose()
    private.engine.cache_clear()
    private.box.cache_clear()


def test_isolation(workspace, monkeypatch):
    post, pid, register, _ = workspace
    token = approved(post, pid)
    post("revoke", id=pid)
    post("challenge", "client", token=token, status=403)
    second = approved(post, pid, 1)
    assert token != second
    post("logout")
    post("load", status=401)
    register("other@example.com")
    assert not post("load")["projects"]
    post("delete", id=pid, status=403)
    post("logout")
    post("login", "auth", email="owner@example.com", password="a test password")
    assert post("load")["projects"][0]["id"] == pid
    future = private.now() + 3601
    monkeypatch.setattr(private, "now", lambda: future)
    post("challenge", "client", token=second, status=403)


@pytest.mark.parametrize("days", [0, 7])
def test_delivery(workspace, days):
    post, pid, _, code = workspace
    post("profile", title="Studio", name="Alex", days=days, designs=True)
    token = approved(post, pid)
    post("submit", "client", token=token, status=403)
    post("challenge", "client", token=token)
    post("verify", "client", token=token, code="bogus", status=400)
    result = post("verify", "client", token=token, code=code())
    form = result["form"]
    assert "email" not in form and form["industry"] == "Bakery"
    assert any(q["when"] for q in form["questions"])
    data = {
        "token": token,
        "grant": result["grant"],
        "answers": {q["id"]: "Yes" for q in form["questions"]},
        "choices": {"Palette": form["styles"][0]},
    }
    post("submit", "client", **data)
    post("submit", "client", status=403, **data)
    project = post("load")["projects"][0]
    assert project["preferences"] == [data["choices"]]
    chat = project["conversations"][0]
    if days:
        assert chat["body"]["turns"]
        post("remove", id=pid, text=chat["id"])
    else:
        assert chat["body"] is None
        assert post("collect", id=pid, text=chat["id"])["turns"]
        post("collect", id=pid, text=chat["id"], status=403)
    assert not post("load")["projects"][0]["conversations"]
    post("delete", id=pid)
    assert not post("load")["projects"]


def test_personalized_follow_up():
    from app.discovery import follow_up, questionnaire

    form = questionnaire("Bakery", "Modern booking studio website for a bakery")
    assert form["styles"][0] == "Studio"
    gate = next(q for q in form["questions"] if q["id"] == "gate")
    follow_up(
        form,
        [{"turns": [{"question": gate["label"], "answer": "No"}]}],
        ["Name a competitor", "name a competitor "],
    )
    assert not any(q["when"] or q["id"] == "gate" for q in form["questions"])
    assert sum(q["id"].startswith("custom") for q in form["questions"]) == 1


def test_temporary_expiry(workspace, monkeypatch):
    post, pid, _, code = workspace
    token = approved(post, pid)
    post("challenge", "client", token=token)
    result = post("verify", "client", token=token, code=code())
    answers = {q["id"]: "No" for q in result["form"]["questions"] if not q["when"]}
    post("submit", "client", token=token, grant=result["grant"], answers=answers)
    assert post("load")["projects"][0]["conversations"]
    post("logout")
    future = private.now() + 86401
    monkeypatch.setattr(private, "now", lambda: future)
    post("login", "auth", email="owner@example.com", password="a test password")
    assert not post("load")["projects"][0]["conversations"]


def test_https_delivery(workspace, monkeypatch):
    post, _, _, _ = workspace
    monkeypatch.setenv("BREVO_API_KEY", "test")
    monkeypatch.setenv("EMAIL_FROM", "sender@example.com")
    import httpx

    sent = []

    def send(url, **kwargs):
        assert url == "https://api.brevo.com/v3/smtp/email"
        sent.append(kwargs["json"])
        return httpx.Response(201, request=httpx.Request("POST", url))

    monkeypatch.setattr(private.httpx, "post", send)
    result = post("reset", "auth", email="owner@example.com")
    assert sent[0]["to"] == [{"email": "owner@example.com"}]
    assert sent[0]["textContent"].split()[1] not in str(result)

    def unavailable(*args, **kwargs):
        raise httpx.ConnectTimeout("unavailable")

    monkeypatch.setattr(private.httpx, "post", unavailable)
    post("reset", "auth", email="owner@example.com", status=503)


def test_google_ticket(workspace, monkeypatch):
    import httpx

    url = "https://script.google.com/macros/s/mock/exec"
    monkeypatch.setenv("GOOGLE_MAIL_URL", url)

    def send(self, target, json):
        assert target == url
        with pytest.raises(private.Failure):
            private.confirm_mail(
                private.MailTicket(**{**json, "email": "other@example.com"})
            )
        assert private.confirm_mail(private.MailTicket(**json))["accepted"]
        with pytest.raises(private.Failure):
            private.confirm_mail(private.MailTicket(**json))
        return httpx.Response(
            302, headers={"location": "https://script.googleusercontent.com/result"}
        )

    monkeypatch.setattr(httpx.Client, "post", send)
    monkeypatch.setattr(
        httpx.Client, "get", lambda *a, **kw: httpx.Response(200, text="sent")
    )
    assert "inbox" in private.deliver("owner@example.com", "00112233")


def test_username_signup_and_login(workspace):
    post, _, _, _ = workspace
    credentials = {"username": "Studio_One", "password": "a test password"}
    post("register", "auth", username="bad@email.com", status=422)
    post("register", "auth", username="studio", password="short", status=400)
    post("register", "auth", **credentials)
    post("profile", title="My studio", name="Alex")
    post("logout")
    post("load", status=401)
    post("register", "auth", status=409, **credentials)
    post("reset", "auth", status=400, **credentials)
    post("login", "auth", username="studio_one", password="wrong", status=401)
    post("login", "auth", username="studio_one", password=credentials["password"])
    assert post("load")["workspace"] == "My studio"


def test_email_as_login_alias(workspace):
    post, _, _, _ = workspace
    data = {"email": "alex.test123@example.com", "password": "a test password"}
    post("register", "auth", **data)
    assert post("load")["email"] == data["email"]
    post("logout")
    post("login", "auth", email=data["email"].upper(), password=data["password"])
    assert post("load")["name"] == "alex.test123"
    post("register", "auth", status=409, **data)
    post(
        "register",
        "auth",
        email="owner@example.com",
        password=data["password"],
        status=409,
    )


def approved(post, pid, hours=48):
    state = post("load", "studio", id=pid)
    if state["state"] != "Draft":
        post(
            "save",
            "studio",
            id=pid,
            version=state["version"],
            content=state["content"],
            status=409,
        )
        post("reopen", "studio", id=pid, version=state["version"])
        state = post("load", "studio", id=pid)
    body = state["content"]
    body["hours"] = hours
    v = post("save", "studio", id=pid, version=state["version"], content=body)[
        "version"
    ]
    approved = post("approve", "studio", id=pid, version=v, content=body)
    post("challenge", "client", token=approved["token"], status=403)
    release = {
        "id": pid,
        "version": v,
        "recipient": state["recipient"],
        "message": approved["message"],
        "mode": "sandbox" if state["sandbox"] else "manual",
    }
    post("release", "studio", **release)
    post("release", "studio", status=409, **release)
    return approved["token"]


def test_inbox_and_approval(workspace):
    post, _pid, register, _ = workspace
    post("profile", name="Test", days=7, title="Studio")
    msg = {"channel": "instagram", "text": "I need a fashion website for dresses"}
    post("sandbox", "channels", **msg)
    post("sandbox", "channels", **msg)
    inbox = post("list", "channels")["messages"]
    assert len(inbox) == 1
    assert inbox[0]["verdict"]["classification"] == "NEW_PROJECT_REQUEST"
    create = {"selected": [inbox[0]["id"]], "title": "Launch", "client": "Wear"}
    project = post("import", "studio", **create)["id"]
    post("import", "studio", status=409, **create)
    token = approved(post, project)
    assert "SIMULATE" in post("challenge", "client", token=token)["notice"]
    client = post("verify", "client", token=token, code="SIMULATE")
    assert len(client["form"]["concepts"]) == 3 and "brief" not in client["form"]
    state = post("load", "studio", id=project)
    post("reopen", "studio", id=project, version=state["version"])
    post("challenge", "client", token=token, status=403)
    register("other@example.com")
    post("load", "studio", id=project, status=403)
    post("import", "studio", status=400, **create)


def test_gmail_approval_and_unknown(workspace, monkeypatch):
    import base64
    from urllib.parse import parse_qs, urlsplit

    from app import providers as pr

    post, _, _, _ = workspace
    post("profile", name="Test", title="Studio", days=7)
    for k in ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI"):
        monkeypatch.setenv(k, "fixture")
    post("connect", "channels", status=400)
    url = post("connect", "channels", consent=True, sending=True)["url"]
    params = parse_qs(urlsplit(url).query)
    assert pr.SEND in params["scope"][0]
    client = post.client
    assert client.get("/api/oauth/gmail?state=wrong&code=test").status_code == 403
    callback = "/api/oauth/gmail?state=" + params["state"][0] + "&code=test"
    monkeypatch.setattr(
        pr,
        "exchange",
        lambda *_: {
            "address": "owner@example.com",
            "cursor": "1",
            "started": 0,
            "send": True,
            "refresh": "fixture",
        },
    )
    assert client.get(callback, follow_redirects=False).status_code == 303
    assert client.get(callback).status_code == 403
    calls = []

    def fake(method, url, *args, **kw):
        if url == pr.GOOGLE:
            return {"access_token": "fixture"}
        if url.endswith("/profile"):
            return {"emailAddress": "owner@example.com", "historyId": "2"}
        if url.endswith("/history"):
            return {
                "historyId": "2",
                "history": [{"messagesAdded": [{"message": {"id": "m"}}]}],
            }
        if url.endswith("/messages/m"):
            return {
                "threadId": "T",
                "id": "m",
                "labelIds": ["INBOX"],
                "internalDate": str(private.now() * 1000),
                "payload": {
                    "headers": [
                        {"name": "From", "value": "Client <customer@example.com>"}
                    ],
                    "mimeType": "text/html",
                    "body": {
                        "data": base64.urlsafe_b64encode(
                            b"<script>bad()</script><p>I need a website</p>"
                        ).decode()
                    },
                },
            }
        assert (
            method == "POST"
            and url.endswith("/messages/send")
            and kw["json"]["threadId"] == "T"
        )
        calls.append(url)
        raise pr.ProviderError("Provider unavailable")

    monkeypatch.setattr(pr, "call", fake)
    for _ in range(2):
        assert post("sync", "channels")["state"] == "Connected"
    messages = post("list", "channels")["messages"]
    assert len(messages) == 1 and messages[0]["text"] == "I need a website"
    summary = post("summary", "channels")
    assert summary["needsReview"] and "messages" not in summary
    assert messages[0]["verdict"]["classification"] == "UNCERTAIN"
    pid = post(
        "import", "studio", selected=[messages[0]["id"]], title="Shop", client="Shop"
    )["id"]
    post("load", "directions", id=pid, consent=True, status=409)
    from app.routes import studio

    with monkeypatch.context() as m:
        m.setattr(studio.settings, "llm_mode", "live")
        seen = []

        async def render(task, text, industry):
            seen.append((task, text))
            return {"brief": "Proposed scope"}

        m.setattr(studio, "render", render)
        params = {"id": pid, "task": "analysis", "approvedText": messages[0]["text"]}
        post("load", "suggest", status=409, **params)
        for bad in [
            {"approvedText": "another email"},
            {"approvedText": ""},
            {"task": "revision"},
            {"task": "concepts"},
        ]:
            post("load", "suggest", status=409, consent=True, **{**params, **bad})
        assert not seen
        post("load", "suggest", consent=True, **params)
        assert seen == [("analysis", "I need a website")]
        assert post("load", "suggestion", id=pid)["result"]["brief"] == "Proposed scope"
    body = post("load", "studio", id=pid)["content"]
    v = post("save", "studio", id=pid, content=body)["version"]
    post("approve", "studio", id=pid, content=body, status=409)
    msg = post("approve", "studio", id=pid, version=v, content=body)["message"]
    release = {"mode": "provider", "version": v, "id": pid, "message": msg}
    post("release", "studio", recipient="other@example.com", status=409, **release)
    post("release", "studio", recipient="customer@example.com", status=409, **release)
    assert not calls
    monkeypatch.setenv("GOOGLE_MAIL_URL", "fixture")
    monkeypatch.setenv("ENABLE_APPROVED_SEND", "1")
    assert (
        post("release", "studio", recipient="customer@example.com", **release)["status"]
        == "Delivery unknown"
    )
    post("release", "studio", recipient="customer@example.com", status=409, **release)
    assert len(calls) == 1


def test_signed_hook(workspace, monkeypatch):
    import hmac
    import json

    from app.routes import channels

    post, _, _, _ = workspace
    post("profile", name="Test", title="Studio", days=7)
    monkeypatch.setenv("INSTAGRAM_APP_SECRET", "fixture")
    with private.engine().begin() as db:
        u = db.scalar(private.select(private.accounts.c.id))
        channels.save_connection(db, u, "instagram", {}, {"address": "111"})
    event = {
        "sender": {"id": "222"},
        "timestamp": private.now() * 1000,
        "message": {"text": "We need an app", "mid": "one"},
    }
    data = json.dumps({"entry": [{"id": "111", "messaging": [event, event]}]}).encode()
    path = "/api/webhooks/instagram"
    assert post.client.post(path, content=data).status_code == 403
    sig = "sha256=" + hmac.digest(b"fixture", data, "sha256").hex()
    assert (
        post.client.post(
            path, content=data, headers={"x-hub-signature-256": sig}
        ).status_code
        == 200
    )
    assert len(post("list", "channels")["messages"]) == 1
    assert post.client.post("/api/internal/tick").status_code == 403


def test_suggestion_guardrails(workspace, monkeypatch):
    from app import intake, synthesis
    from app.routes import studio

    post, pid, _, _ = workspace
    monkeypatch.setattr(studio.settings, "llm_mode", "live")
    post("load", "directions", id=pid, status=409)
    body = post("load", "studio", id=pid)["content"]
    post("save", "studio", id=pid, content=body)
    proposal = {
        "findings": [
            {
                "area": "Business",
                "status": "Requested",
                "fact": "Bakery",
                "quote": "Imaginary cafe",
            }
        ],
        "questions": [
            {
                "label": "What fillings?",
                "options": [],
                "required": True,
                "reason": "Unspecified",
            }
        ],
        "concepts": intake.concepts("Bakery", "Cakes"),
    }

    async def generate(*args, **kwargs):
        return synthesis.Proposal(**proposal)

    monkeypatch.setattr(synthesis, "generate", generate)
    req = {"id": pid, "task": "analysis", "consent": True}
    post("load", "directions", status=422, **req)
    proposal["findings"][0]["quote"] = "Bakery"
    assert "Bakery" in post("load", "directions", **req)["brief"]
    post("load", "suggest", **req)
    job = post("load", "suggestion", id=pid)
    assert job["state"] == "Ready" and "Bakery" in job["result"]["brief"]
    assert post("cancel", "suggestion", id=pid)["state"] == "Idle"
    proposal["concepts"][1]["layout"] = "split"
    post("load", "directions", status=422, **req)

    async def offline(*args, **kwargs):
        raise private.Failure(503, "offline", "Unavailable")

    monkeypatch.setattr(synthesis, "generate", offline)
    post("load", "directions", status=503, **req)
    assert post("load", "studio", id=pid)["content"]["brief"] == body["brief"]


def test_whatsapp_blocked(workspace, monkeypatch):
    import hmac
    import json

    from app.routes import channels

    post, _, _, _ = workspace
    post("profile", title="Test", name="Test", days=7)
    with private.engine().begin() as db:
        owner = db.scalar(private.select(private.accounts.c.id))
    for k in (
        "META_APP_SECRET",
        "META_WEBHOOK_VERIFY_TOKEN",
        "WHATSAPP_TEST_ACCESS_TOKEN",
    ):
        monkeypatch.setenv(k, "fixture")
    monkeypatch.setenv("WHATSAPP_WORKSPACE_ID", owner)
    monkeypatch.setenv("WHATSAPP_PHONE_NUMBER_ID", "12345")
    monkeypatch.setattr(channels.provider, "call", lambda *_: {})
    post("connect", "channels", channel="whatsapp", consent=True)
    value = {
        "metadata": {"phone_number_id": "12345"},
        "messages": [
            {
                "from": "987",
                "id": "w1",
                "type": "text",
                "timestamp": str(private.now()),
                "text": {"body": "Please design a website"},
            }
        ],
    }
    data = json.dumps({"entry": [{"changes": [{"value": value}]}]}).encode()
    sig = "sha256=" + hmac.digest(b"fixture", data, "sha256").hex()
    for _ in range(2):
        assert (
            post.client.post(
                "/api/webhooks/whatsapp",
                content=data,
                headers={"x-hub-signature-256": sig},
            ).status_code
            == 200
        )
    inbox = post("list", "channels")["messages"]
    assert len(inbox) == 1
    pid = post(
        "import",
        "studio",
        title="Sample",
        client="Sample",
        selected=[inbox[0]["id"]],
        email="client@example.com",
    )["id"]
    body = post("load", "studio", id=pid)["content"]
    v = post("save", "studio", id=pid, content=body)["version"]
    message = post("approve", "studio", id=pid, version=v, content=body)["message"]
    post(
        "release",
        "studio",
        id=pid,
        version=v,
        recipient="987",
        message=message,
        mode="provider",
        status=409,
    )
    pending = post("load", "studio", id=pid)
    assert pending["state"] == "Awaiting sending approval"
    assert "cost policy" in pending["restriction"]


def test_gmail_expired_cursor_and_credentials(workspace, monkeypatch):
    from app import providers as pr

    secret = {"address": "tester@example.com", "started": 0, "cursor": "1"}
    monkeypatch.setattr(pr, "access", lambda *_: "fake")

    def call(method, url, token, params):
        if url.endswith("profile"):
            return {"emailAddress": secret["address"], "historyId": "555"}
        if url.endswith("history"):
            raise pr.ProviderError("History expired")
        return {"nextPageToken": "more"} if not params["pageToken"] else {}

    monkeypatch.setattr(pr, "call", call)
    pr.sync(secret, {})
    assert secret["resync"] and secret["cursor"] == "1"
    pr.sync(secret, {})
    assert secret["cursor"] == "555" and not secret["resync"]

    def expired(*args):
        raise pr.ProviderError("Authorization required")

    monkeypatch.setattr(pr, "access", expired)
    with pytest.raises(pr.ProviderError, match="Authorization required"):
        pr.sync(secret, {})
    assert secret["cursor"] == "555"


def test_inbox_migration_existing_data():
    from importlib import import_module

    from alembic.migration import MigrationContext
    from alembic.operations import Operations
    from sqlalchemy import create_engine, inspect

    from app.database import accounts, automation_tables, meta

    migration = import_module("migrations.versions.002_inbox")
    with create_engine("sqlite:///:memory:").begin() as db:
        meta.create_all(
            db, tables=[t for t in meta.sorted_tables if t not in automation_tables]
        )
        db.execute(accounts.insert().values(id="existing", email="fixture@example.com"))
        with Operations.context(MigrationContext.configure(db)):
            migration.upgrade()
            migration.upgrade()
            assert all(inspect(db).has_table(t.name) for t in automation_tables)
            migration.downgrade()
            assert not any(inspect(db).has_table(t.name) for t in automation_tables)
            assert db.scalar(private.select(accounts.c.id)) == "existing"


def test_instagram_mock_authorization(workspace, monkeypatch):
    from urllib.parse import parse_qs, urlsplit

    from app import providers as p

    post, _, _, _ = workspace
    post("profile", title="Studio", name="Test", days=7)
    for k in (
        "INSTAGRAM_APP_ID",
        "INSTAGRAM_APP_SECRET",
        "INSTAGRAM_REDIRECT_URI",
        "META_WEBHOOK_VERIFY_TOKEN",
    ):
        monkeypatch.setenv(k, "mock")
    steps = iter(
        [
            {"access_token": "short"},
            {"access_token": "long", "expires_in": 800000},
            {"user_id": "33"},
            {"success": True},
        ]
    )
    monkeypatch.setattr(p, "call", lambda *args, **kwargs: next(steps))
    url = post("connect", "channels", channel="instagram", consent=True)["url"]
    query = parse_qs(urlsplit(url).query)
    assert "instagram_business_manage_messages" in query["scope"][0]
    path = "/api/oauth/instagram?code=fake&state=" + query["state"][0]
    assert post.client.get(path, follow_redirects=False).status_code == 303
    assert post("list", "channels")["connections"][1]["state"] == "Connected"
    post("pause", "channels", channel="instagram")
    post("sync", "channels", channel="instagram", status=409)
    post("disconnect", "channels", channel="instagram")
    assert post("list", "channels")["connections"][1]["state"] == "Not connected"


def test_typed_form_and_private_notes(workspace):
    post, _, _, _ = workspace
    post("profile", name="Test", title="Studio", days=7)
    post("sandbox", "channels", text="Please design a cafe website")
    msg = post("list", "channels")["messages"][0]
    pid = post("import", "studio", title="Cafe", client="Sample", selected=[msg["id"]])[
        "id"
    ]
    content = post("load", "studio", id=pid)["content"]
    content["questions"] = [
        {
            "id": k,
            "label": k + " field",
            "options": [],
            "kind": k,
            "when": "",
            "reason": "Do not publish",
        }
        for k in (
            "date",
            "number",
            "multi",
            "select",
            "single",
            "color",
            "long",
            "yesno",
        )
    ]
    post("save", "studio", id=pid, content=content, status=400)
    for q in content["questions"][2:5]:
        q["options"] = ["Option A", "Option B"]
    content["concepts"][0]["accent"] = "#ef7300"
    v = post("save", "studio", id=pid, content=content)["version"]
    token = approved(post, pid)
    result = post("verify", "client", token=token, code="SIMULATE")
    assert "Do not publish" not in str(result)
    assert result["form"]["concepts"][0]["accent"] == "#ef7300"
    answers = {
        "date": "2027-01-01",
        "number": "15",
        "multi": "Option A | Option B",
        "select": "Option A",
        "single": "Option B",
        "long": "Test\nresponse",
        "color": "#204494",
        "yesno": "Yes",
    }
    payload = {
        "token": token,
        "grant": result["grant"],
        "choices": {"Navigation": "Editorial"},
    }
    for field in ("date", "number", "multi", "select", "single", "color", "yesno"):
        post(
            "submit",
            "client",
            answers={**answers, field: "invalid"},
            status=400,
            **payload,
        )
    post("submit", "client", answers=answers, **payload)
    overview = post("load")
    item = next(p for p in overview["projects"] if p["id"] == pid)
    assert item["stage"] == "Submitted"
    assert item["formVersion"] != v
    assert item["conversations"][0]["body"]["version"] == item["formVersion"]


def test_targeted_refinements_require_consent_and_do_not_overwrite(
    workspace, monkeypatch
):
    from app.routes import studio

    post, pid, _, _ = workspace
    monkeypatch.setattr(studio.settings, "llm_mode", "live")
    data = post("load", "studio", id=pid)["content"]
    v = post("save", "studio", id=pid, content=data)["version"]
    data["questions"][0]["label"] = "What date works for mail@example.com?"
    data["concepts"][0]["headline"] = "Contact mail@example.com"
    params = {
        "id": pid,
        "content": data,
        "selected": [data["questions"][0]["id"]],
        "task": "analysis",
        "refinement": "omit mail@example.com",
    }
    post("load", "directions", **params, status=409)

    async def fake(prompt, text, schema, context):
        assert "mail@example.com" not in str(context)
        if schema is studio.Concept:
            return schema(**{**data["concepts"][1], "headline": "Morning selection"})
        return schema(
            questions=[
                {
                    "label": "Which day should we launch?",
                    "reason": "Missing date",
                    "required": True,
                    "options": [],
                }
            ]
        )

    monkeypatch.setattr(studio, "generate", fake)
    result = post("load", "directions", consent=True, **params)
    assert result["questions"][0]["label"].startswith("Which day")
    params.update(task="concepts", selected=[data["concepts"][0]["style"]])
    updated = post("load", "directions", consent=True, **params)["concept"]
    assert updated["style"] == data["concepts"][0]["style"]
    assert updated["layout"] == data["concepts"][0]["layout"]
    saved = post("load", "studio", id=pid)
    assert saved["version"] == v
    assert saved["content"]["concepts"][0]["headline"] != "Morning selection"


@pytest.mark.parametrize(
    "request_text,expected",
    [
        ("Build us a website for our satellite antenna testing lab", "website"),
        ("We would like a website for our maritime arbitration practice", "website"),
        ("I need a logo and a website for our ceramics workshop", "website"),
        ("Redesign our existing website for a precision laboratory", "website"),
        ("Can you create a landing page for our translation agency?", "website"),
        ("I need a site for my drone repair company", "website"),
        ("Website for a mineral exploration company", "website"),
        ("Our existing website is linked for context. Design packaging.", "theme"),
        ("I want a logo for our website", "theme"),
        ("We need a brochure. See our website for details", "theme"),
        ("I want a website. Actually no website, packaging only", "theme"),
        ("Please create a mobile app, not a website", "theme"),
        ("Can you help with our brand?", "theme"),
        ("We need an inspection at a construction site", "theme"),
        ("I need website copy for my studio", "theme"),
        ("We don't need a website for our group", "theme"),
        ("We need business cards in the style of this website", "theme"),
    ],
)
def test_design_scope(request_text, expected):
    from app.design import design_mode

    assert design_mode(request_text) == expected


@pytest.mark.parametrize(
    "mode,kind,subject",
    [
        ("theme", "logo", "calibration laboratory"),
        ("website", "website", "marine salvage team"),
    ],
)
def test_open_sector_themes_and_templates(workspace, monkeypatch, mode, kind, subject):
    from app.routes import studio

    post, _, _, code = workspace
    monkeypatch.setattr(studio.settings, "llm_mode", "live")
    text = f"We need a {kind} for our {subject}."
    pid = post(
        "create",
        title="Project",
        client="West",
        email="west@example.com",
        text=text,
    )["id"]
    draft = post("load", "studio", id=pid)
    assert draft["designMode"] == mode
    concepts = draft["content"]["concepts"]
    assert concepts[0]["business"].lower() == subject

    async def generate(prompt, source, schema, context):
        assert source == text
        assert (
            "website templates" if mode == "website" else "visual brand themes"
        ) in prompt
        return schema(
            concepts=[
                {
                    **c,
                    "sections": ["Wreck recovery", "Vessel surveys"]
                    if mode == "website"
                    else ["Optical lines", "Precision"],
                }
                for c in concepts
            ]
        )

    monkeypatch.setattr(studio, "generate", generate)
    result = post("load", "directions", id=pid, consent=True)
    assert result["concepts"][0]["sections"][0] == (
        "Wreck recovery" if mode == "website" else "Optical lines"
    )
    token = approved(post, pid)
    post("challenge", "client", token=token)
    verified = post("verify", "client", token=token, code=code())
    form = verified["form"]
    assert form["designMode"] == mode
    params = {
        "token": token,
        "grant": verified["grant"],
        "answers": {q["id"]: "Yes" for q in form["questions"]},
    }
    post(
        "submit",
        "client",
        status=403,
        choices={("Navigation" if mode == "theme" else "Mood"): "Editorial"},
        **params,
    )


def test_custom_industry(workspace):
    post, _, _, _ = workspace
    args = {
        "title": "Independent",
        "client": "North",
        "text": "Please build us a website.",
        "email": "north@example.org",
    }
    post("create", **args, industry="contact@example.org", status=400)
    pid = post("create", **args, industry="Underwater acoustic engineering")["id"]
    draft = post("load", "studio", id=pid)
    assert draft["designMode"] == "website"
    assert all(
        c["business"] == "Underwater acoustic engineering"
        for c in draft["content"]["concepts"]
    )
    assert post("preview", id=pid)["industry"] == "Underwater acoustic engineering"


def test_incoming_plugin(workspace):
    post, _, _, _ = workspace
    post("profile", title="Studio", name="Test", days=7)
    post("connect", "channels", channel="webhook", status=400)
    token = post("connect", "channels", channel="webhook", consent=True)["webhookKey"]
    summary = post("summary", "channels")
    assert token not in str(summary)
    conn = next(c for c in summary["connections"] if c["channel"] == "webhook")
    assert conn["state"] == "Ready for messages"
    path = "/api/incoming/" + conn["identity"]
    headers = {"Authorization": "Bearer " + token}
    data = {
        "external": "1",
        "thread": "A",
        "sender": "client",
        "text": "Please build a website",
    }
    assert post.client.post(path, json=data).status_code == 403
    for _ in range(2):
        assert post.client.post(path, headers=headers, json=data).status_code == 200
    assert (
        post.client.post(
            path,
            headers=headers,
            json={**data, "external": "2", "text": "Unselected message"},
        ).status_code
        == 200
    )
    inbox = post("list", "channels")["messages"]
    assert len(inbox) == 2
    chosen = next(m for m in inbox if m["text"] == data["text"])
    pid = post(
        "import",
        "studio",
        selected=[chosen["id"]],
        client="Test",
        title="Web",
        email="client@example.org",
    )["id"]
    project = next(p for p in post("load")["projects"] if p["id"] == pid)
    assert project["text"] == data["text"]
    post("pause", "channels", channel="webhook")
    assert post.client.post(path, headers=headers, json=data).status_code == 403
    post("resume", "channels", channel="webhook")
    assert post.client.post(path, headers=headers, json=data).status_code == 200
    post("disconnect", "channels", channel="webhook")
    assert post.client.post(path, headers=headers, json=data).status_code == 403


def test_temporary_guest_inbox(workspace, monkeypatch):
    from app.routes import channels

    post, _, _, _ = workspace
    guest = "guest-channels"
    post("connect", guest, channel="webhook", status=409)
    post("connect", guest, channel="webhook", sending=True, consent=True, status=403)
    token = post("connect", guest, channel="webhook", consent=True)["webhookKey"]
    summary = post("summary", guest)
    url = "/api/incoming/" + next(
        c["identity"] for c in summary["connections"] if c["channel"] == "webhook"
    )
    data = {
        "external": "1",
        "sender": "visitor",
        "thread": "one",
        "text": "A private selection",
    }
    header = {"Authorization": "Bearer " + token}
    assert post.client.post(url, headers=header, json=data).status_code == 200
    assert len(post("list", guest)["messages"]) == 1
    assert not post("list", "channels")["messages"]
    other = TestClient(app)
    assert (
        other.post(
            "/api/private/guest-channels",
            json={"action": "list"},
            headers={"X-BriefReady": "1"},
        ).json()["messages"]
        == []
    )
    post("end", "guest-end")
    assert post.client.post(url, headers=header, json=data).status_code == 403
    post("connect", guest, channel="webhook", consent=True)
    monkeypatch.setattr(private, "now", lambda: channels.now() + 1801)
    assert not any(c["config"] for c in post("summary", guest)["connections"])
    with private.engine().begin() as db:
        assert not db.scalar(
            private.select(private.accounts.c.id).where(
                private.accounts.c.id.like("guest:%")
            )
        )
