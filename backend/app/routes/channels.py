import hmac
import json
import os
from types import SimpleNamespace
from typing import Literal

import httpx
from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import RedirectResponse
from pydantic import EmailStr, Field
from sqlalchemy import delete, insert, select, update

from app import providers as provider
from app.config import settings
from app.database import accounts, codes, engine, jobs, production, sessions
from app.database import connections as C
from app.database import inbound as M
from app.intake import Intent, detect
from app.routes.private import (
    Input,
    digest,
    fail,
    guard,
    now,
    purge,
    read,
    row,
    seal,
    throttle_in,
    uid,
    user,
)

router = APIRouter(prefix="/api")
Channel = Literal["gmail", "instagram", "whatsapp", "webhook"]
channels = ("gmail", "instagram", "whatsapp", "webhook")


def cid(owner, channel):
    return digest(owner + ":" + channel)


def locked(db, key):
    return (
        db.execute(select(C).where(C.c.id == key).with_for_update()).mappings().first()
    )


def enqueue(db, u, channel, remote, m, sandbox=False):
    item = dict(m, sandbox=sandbox, remote=remote)
    if not u.days or not item["text"].strip():
        return
    key = digest(json.dumps([u.id, channel, remote, item["external"]]))
    if row(db, M, M.c.id == key):
        return
    thread = digest(json.dumps([u.id, channel, remote, item["sender"], item["thread"]]))
    previous = (
        db.execute(
            select(M)
            .where(M.c.thread == thread)
            .order_by(M.c.received.desc())
            .limit(10)
        )
        .mappings()
        .all()
    )
    for prev in previous:
        if " ".join(read(prev.body)["text"].lower().split()) == " ".join(
            item["text"].lower().split()
        ):
            return
    item["verdict"] = (
        detect(item["text"], any(p.related for p in previous)).model_dump()
        if sandbox
        else {
            "classification": "UNCERTAIN",
            "reason": "Awaiting freelancer review",
            "quote": "",
            "confidence": 0,
        }
    )
    status = (
        "Ignored"
        if item["verdict"]["classification"]
        in ("PERSONAL_OR_UNRELATED", "SPAM_OR_PROMOTION")
        else "Needs review"
    )
    db.execute(
        insert(M).values(
            id=key,
            owner=u.id,
            channel=channel,
            thread=thread,
            received=item["received"],
            body=seal(item),
            status=status,
            expires=now() + u.days * 86400,
        )
    )


def whatsapp_account(owner):
    """Use operator-verified phone assignments. Never accept a phone ID from inbox users."""
    if not os.getenv("META_APP_SECRET") or not os.getenv("META_WEBHOOK_VERIFY_TOKEN"):
        return None
    try:
        accounts_config = json.loads(os.getenv("WHATSAPP_BUSINESS_ACCOUNTS") or "{}")
        item = accounts_config.get(owner)
        if (
            item
            and isinstance(item.get("phone_id"), str)
            and item["phone_id"].isdigit()
            and isinstance(item.get("access_token"), str)
            and item["access_token"]
        ):
            return {"address": item["phone_id"], "access": item["access_token"]}
    except (ValueError, TypeError, AttributeError):
        return None
    if provider.configured("whatsapp") and os.getenv("WHATSAPP_WORKSPACE_ID") == owner:
        return {
            "address": os.environ["WHATSAPP_PHONE_NUMBER_ID"],
            "access": os.environ["WHATSAPP_TEST_ACCESS_TOKEN"],
        }
    return None


def refresh(db, c):
    s = read(c.secret)
    cfg = read(c.config)
    try:
        if c.channel == "gmail":
            batch = provider.sync(s, cfg)
            u = row(db, accounts, accounts.c.id == c.owner)
            for m in batch:
                enqueue(db, u, c.channel, c.remote, m)
        else:
            if c.channel == "instagram" and s["expires"] < now() + 604800:
                token = provider.call(
                    "GET",
                    "https://graph.instagram.com/refresh_access_token",
                    params={
                        "grant_type": "ig_refresh_token",
                        "access_token": s["access"],
                    },
                )
                s.update(
                    access=token["access_token"], expires=now() + token["expires_in"]
                )
            host = (
                "graph.instagram.com"
                if c.channel == "instagram"
                else "graph.facebook.com"
            )
            provider.call(
                "GET", "https://" + host + "/v26.0/" + s["address"], s["access"]
            )
        fields = {
            "state": "Connected",
            "secret": seal(s),
            "last": now(),
            "due": now() + (cfg["interval"] if c.channel == "gmail" else 86400),
        }
    except (provider.ProviderError, ValueError, KeyError, TypeError) as exc:
        fields = {
            "state": str(exc) if isinstance(exc, provider.ProviderError) else "Error",
            "due": now() + 900,
        }
    db.execute(update(C).where(C.c.id == c.id).values(**fields))
    return {"state": fields["state"]}


class Control(Input):
    action: Literal[
        "list",
        "summary",
        "connect",
        "disconnect",
        "pause",
        "resume",
        "sync",
        "sandbox",
        "delete",
        "correct",
        "pauseAll",
        "configure",
    ]
    channel: Channel = "gmail"
    interval: Literal[120, 300, 900] = 300
    history: Literal[0, 1, 7] = 0
    label: str = Field("INBOX", pattern=r"^[\w-]{1,100}$")
    allow: list[EmailStr] = Field(default_factory=list, max_length=50)
    block: list[EmailStr] = Field(default_factory=list, max_length=50)
    sending: bool = False
    id: str = ""
    classification: Intent = "UNCERTAIN"
    text: str = Field("", max_length=5000)
    email: EmailStr = "fiction@example.com"
    consent: bool = False


GUEST_COOKIE = "__Host-br-guest" if production else "br-guest"


def guest_owner(db, request, response, b):
    # This cookie cannot be used as a workspace session, even if copied.
    token = request.cookies.get(GUEST_COOKIE, "")
    key = "guest:" + digest(token)
    session = (
        row(db, sessions, (sessions.c.id == key) & (sessions.c.expires > now()))
        if token
        else None
    )
    if session:
        return row(db, accounts, accounts.c.id == session.owner)
    if b.action in ("summary", "list"):
        return SimpleNamespace(id="guest:empty")
    if b.action != "connect" or not b.consent:
        fail("Open plugins and connect again.", 409)
    throttle_in(db, "guest-inbox:" + request.client.host, 20)
    token = uid()
    owner = "guest:" + uid()
    db.execute(
        insert(accounts).values(
            id=owner,
            email=owner,
            password="",
            name="Guest",
            workspace="",
            days=1,
            briefs=False,
            designs=False,
        )
    )
    db.execute(
        insert(sessions).values(
            id="guest:" + digest(token), owner=owner, expires=now() + 1800
        )
    )
    response.set_cookie(
        GUEST_COOKIE,
        token,
        httponly=True,
        samesite="lax",
        secure=production,
        max_age=1800,
    )
    return row(db, accounts, accounts.c.id == owner)


@router.post("/private/guest-channels", dependencies=[Depends(guard)])
def guest_control(b: Control, request: Request, response: Response):
    if (
        b.action in ("sandbox", "correct", "configure")
        or b.sending
        or (b.action == "connect" and b.channel == "whatsapp")
    ):
        fail()
    return handle(b, request, response, guest=True)


@router.post("/private/guest-end", dependencies=[Depends(guard)])
def end_guest(request: Request, response: Response):
    with engine().begin() as db:
        key = "guest:" + digest(request.cookies.get(GUEST_COOKIE, ""))
        session = row(db, sessions, sessions.c.id == key)
        if session and session.owner.startswith("guest:"):
            db.execute(delete(accounts).where(accounts.c.id == session.owner))
    response.delete_cookie(GUEST_COOKIE, secure=production)
    return {"ok": True}


@router.post("/private/channels", dependencies=[Depends(guard)])
def control(b: Control, request: Request, response: Response):
    return handle(b, request, response, guest=False)


def handle(b, request, response, *, guest):

    revoke = None
    with engine().begin() as db:
        purge(db)
        u = guest_owner(db, request, response, b) if guest else user(db, request)
        channel = b.channel
        mine = C.c.owner == u.id
        key = cid(u.id, channel)
        c = locked(db, key)
        if b.action in ("list", "summary"):
            data = []
            for name in channels:
                con = row(db, C, C.c.id == cid(u.id, name))
                data.append(
                    {
                        "channel": name,
                        "configured": bool(whatsapp_account(u.id))
                        if name == "whatsapp"
                        else name == "webhook" or provider.configured(name),
                        "identity": read(con.secret).get("address")
                        if con and con.secret
                        else None,
                        "canSend": bool(
                            con
                            and con.secret
                            and (
                                read(con.secret).get("send")
                                if name == "gmail"
                                else name == "instagram"
                            )
                            and os.getenv("ENABLE_APPROVED_SEND") == "1"
                        ),
                        "state": con.state if con else "Not connected",
                        "last": con.last if con else None,
                        "config": read(con.config) if con else None,
                    }
                )
            if b.action == "summary":
                needs_review = db.scalar(
                    select(M.c.id)
                    .where(M.c.owner == u.id, M.c.status == "Needs review")
                    .limit(1)
                )
                return {"connections": data, "needsReview": bool(needs_review)}
            items = db.execute(
                select(M)
                .where(M.c.owner == u.id)
                .order_by(M.c.received.desc())
                .limit(150)
            ).mappings()
            return {
                "connections": data,
                "messages": [
                    dict(
                        id=i.id,
                        channel=i.channel,
                        status=i.status,
                        thread=i.thread,
                        related=i.related,
                        **{
                            k: v
                            for k, v in read(i.body).items()
                            if k
                            in (
                                "sender",
                                "subject",
                                "received",
                                "text",
                                "verdict",
                                "sandbox",
                                "name",
                                "attachments",
                                "truncated",
                            )
                        },
                    )
                    for i in items
                ],
            }
        if b.action in ("correct", "delete"):
            m = row(db, M, (M.c.owner == u.id) & (M.c.id == b.id))
            if not m:
                fail()
            if b.action == "delete":
                db.execute(delete(M).where(M.c.id == b.id))
            else:
                data = read(m.body)
                data.setdefault("corrections", []).append(
                    [now(), data["verdict"]["classification"], b.classification]
                )
                data["verdict"] = {
                    "classification": b.classification,
                    "confidence": 1,
                    "quote": data["text"][:400],
                    "reason": "Freelancer decision",
                }
                db.execute(
                    update(M)
                    .where(M.c.id == b.id)
                    .values(
                        status="Ignored"
                        if b.classification
                        in ("SPAM_OR_PROMOTION", "PERSONAL_OR_UNRELATED")
                        else "Reviewed",
                        body=seal(data),
                    )
                )
            return {"ok": True}
        if b.action == "pauseAll":
            db.execute(
                update(C).where(mine, C.c.secret.is_not(None)).values(state="Paused")
            )
            db.execute(delete(C).where(mine, C.c.state == "Pending"))
            return {"ok": True}
        if not u.days:
            fail("Enable conversation retention in Settings to import messages.", 400)
        if b.action == "sandbox":
            if not b.text.strip():
                fail("Enter a synthetic message.", 400)
            enqueue(
                db,
                u,
                channel,
                "sandbox",
                {
                    "sender": str(b.email),
                    "external": uid(),
                    "thread": str(b.email),
                    "text": b.text,
                    "received": now(),
                    "subject": "Simulated inquiry",
                },
                True,
            )
            return {"ok": True}
        cfg = {
            "interval": b.interval,
            "history": b.history,
            "label": b.label,
            "allow": [str(x).lower() for x in b.allow],
            "block": [str(x).lower() for x in b.block],
        }
        if b.action == "connect":
            if not b.consent:
                fail("Allow message import first.", 400)
            throttle_in(db, "oauth:" + u.id, 10)
            if channel == "webhook":
                if c:
                    fail("Disconnect the previous connector first.", 409)
                token = uid()
                save_connection(
                    db, u.id, channel, cfg, {"address": uid(), "key": digest(token)}
                )
                db.execute(
                    update(C).where(C.c.id == key).values(state="Ready for messages")
                )
                return {"webhookKey": token}
            if channel == "whatsapp":
                secret = whatsapp_account(u.id)
                if not secret or not secret["address"].isdigit():
                    fail(
                        "A verified WhatsApp Business number must be assigned to this workspace.",
                        400,
                    )
                phone = secret["address"]
                try:
                    provider.call(
                        "GET",
                        "https://graph.facebook.com/v26.0/" + phone,
                        secret["access"],
                    )
                except provider.ProviderError:
                    fail("WhatsApp verification failed.", 400)
                save_connection(db, u.id, channel, cfg, secret)
                return {"ok": True}
            if not provider.configured(channel):
                fail("Provider configuration missing.", 400)
            cfg["sending"] = b.sending
            state, browser = uid(), uid()
            response.set_cookie(
                "br_flow",
                browser,
                httponly=True,
                secure=production,
                samesite="lax",
                max_age=600,
                path="/api/oauth",
            )
            db.execute(
                insert(codes).values(
                    id=digest("oauth:" + state),
                    purpose=u.id,
                    digest=digest(browser + channel),
                    attempts=0,
                    expires=now() + 600,
                )
            )
            # Pending settings live in a separate row until the OAuth round trip completes.
            db.execute(
                insert(C).values(
                    id=digest("flow:" + state),
                    owner=u.id,
                    channel=channel,
                    state="Pending",
                    config=seal(cfg),
                    due=now() + 600,
                )
            )
            return {"url": provider.auth_url(channel, state, b.sending)}
        if not c:
            fail()
        if b.action == "disconnect":
            revoke = read(c.secret)
            db.execute(delete(C).where(mine, C.c.channel == channel))
            db.execute(
                delete(M).where(
                    M.c.owner == u.id, M.c.channel == channel, M.c.related.is_(None)
                )
            )
        elif channel == "webhook" and b.action in ("sync", "configure"):
            fail("Incoming webhooks do not require sync.", 400)
        elif b.action == "configure":
            db.execute(update(C).where(C.c.id == key).values(config=seal(cfg)))
        elif b.action == "sync":
            if c.state == "Paused":
                fail("Resume first.", 409)
            throttle_in(db, "sync:" + key, 6)
            return refresh(db, c)
        else:
            db.execute(
                update(C)
                .where(C.c.id == key)
                .values(
                    state="Paused"
                    if b.action == "pause"
                    else ("Ready for messages" if channel == "webhook" else "Resuming"),
                    due=now(),
                )
            )
    if revoke and channel == "gmail":
        try:
            if not httpx.post(
                "https://oauth2.googleapis.com/revoke",
                data={"token": revoke["refresh"]},
                timeout=8,
            ).is_success:
                return {"warning": "Remove access in your Google account too."}
        except httpx.HTTPError:
            return {"warning": "Remove access in your Google account too."}
    return {"ok": True}


def save_connection(db, owner, channel, cfg, secret):
    key = cid(owner, channel)
    remote = digest(channel + ":" + secret["address"])
    if row(db, C, (C.c.remote == remote) & (C.c.id != key)):
        fail("Account already connected.", 409)
    db.execute(delete(C).where(C.c.id == key))
    db.execute(
        insert(C).values(
            id=key,
            owner=owner,
            channel=channel,
            remote=remote,
            secret=seal(secret),
            state="Connected",
            config=seal(cfg),
            due=now(),
        )
    )


@router.get("/oauth/{channel}")
def callback(
    channel: Literal["gmail", "instagram"], state: str, code: str, request: Request
):
    browser = request.cookies.get("br_flow", "")
    with engine().begin() as db:
        match = db.execute(
            delete(codes)
            .where(
                codes.c.id == digest("oauth:" + state),
                codes.c.digest == digest(browser + channel),
                codes.c.expires > now(),
            )
            .returning(codes.c.purpose)
        ).scalar()
        pending = locked(db, digest("flow:" + state))
        if (
            not browser
            or not match
            or not pending
            or pending.state != "Pending"
            or pending.owner != match
        ):
            fail()
        cfg = read(pending.config)
        db.execute(delete(C).where(C.c.id == pending.id))
    try:
        secret = provider.exchange(channel, code)
    except (KeyError, ValueError, provider.ProviderError):
        fail("Authorization failed. Reconnect from Integrations.", 400)
    with engine().begin() as db:
        u = (
            db.execute(select(accounts).where(accounts.c.id == match).with_for_update())
            .mappings()
            .first()
        )
        if not u or not u.days:
            fail()
        if u.id.startswith("guest:") and not row(
            db,
            sessions,
            (sessions.c.owner == u.id)
            & (sessions.c.expires > now())
            & (
                sessions.c.id
                == "guest:" + digest(request.cookies.get(GUEST_COOKIE, ""))
            ),
        ):
            fail()
        if channel == "gmail":
            secret["send"] = bool(cfg.get("sending") and secret.get("send"))
        if cfg["history"]:
            secret["resync"] = True
        save_connection(db, match, channel, cfg, secret)
    r = RedirectResponse(
        settings.origins[0] + ("/#guest-inbox" if match.startswith("guest:") else "/"),
        303,
    )
    r.delete_cookie("br_flow", path="/api/oauth")
    r.headers["Referrer-Policy"] = "no-referrer"
    return r


@router.post("/internal/tick")
async def tick(request: Request):
    key = os.getenv("INTERNAL_JOB_SECRET", "")
    if len(key) < 32 or not hmac.compare_digest(
        request.headers.get("authorization", ""), "Bearer " + key
    ):
        fail()
    with engine().begin() as db:
        purge(db)
        key = db.scalar(
            select(jobs.c.id)
            .where(jobs.c.state == "Queued", jobs.c.queued > now() - 330)
            .order_by(jobs.c.queued)
            .limit(1)
        )
    if key:
        from app.routes.studio import run_job

        await run_job(key)
        return {"state": "Processed"}
    from starlette.concurrency import run_in_threadpool

    return await run_in_threadpool(tick_connection)


def tick_connection():
    with engine().begin() as db:
        db.execute(delete(C).where(C.c.state == "Pending", C.c.due < now()))
        c = (
            db.execute(
                select(C)
                .where(
                    C.c.due <= now(),
                    C.c.channel != "webhook",
                    ~C.c.owner.like("guest:%"),
                    C.c.secret.is_not(None),
                    C.c.state.not_in(["Paused", "Authorization required"]),
                )
                .order_by(C.c.due)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            .mappings()
            .first()
        )
        if c:
            return refresh(db, c)
    return {"state": "Idle"}


class ForwardedMessage(Input):
    external: str = Field(min_length=1, max_length=200, pattern=r"\S")
    thread: str = Field(min_length=1, max_length=200, pattern=r"\S")
    sender: str = Field(min_length=1, max_length=160, pattern=r"\S")
    text: str = Field(min_length=1, max_length=5000, pattern=r"\S")
    subject: str = Field(default="", max_length=200)


@router.post("/incoming/{address}")
def incoming(address: str, message: ForwardedMessage, request: Request):
    auth = request.headers.get("authorization", "")
    if not auth.startswith("Bearer ") or len(address) > 64:
        fail()
    with engine().begin() as db:
        purge(db)
        c = (
            db.execute(
                select(C)
                .where(
                    C.c.channel == "webhook", C.c.remote == digest("webhook:" + address)
                )
                .with_for_update()
            )
            .mappings()
            .first()
        )
        if (
            not c
            or c.state not in ("Connected", "Ready for messages")
            or not hmac.compare_digest(read(c.secret)["key"], digest(auth[7:]))
        ):
            fail()
        u = row(db, accounts, accounts.c.id == c.owner)
        if not u or not u.days:
            fail()
        throttle_in(db, "incoming:" + c.id, 120)
        enqueue(db, u, "webhook", c.remote, {**message.model_dump(), "received": now()})
        db.execute(
            update(C).where(C.c.id == c.id).values(state="Connected", last=now())
        )
    return {"accepted": True}


@router.get("/webhooks/{channel}")
def verify_hook(channel: Literal["instagram", "whatsapp"], request: Request):
    q = request.query_params
    token = os.getenv("META_WEBHOOK_VERIFY_TOKEN", "")
    if (
        not token
        or q.get("hub.mode") != "subscribe"
        or not hmac.compare_digest(q.get("hub.verify_token", ""), token)
    ):
        fail()
    return Response(q["hub.challenge"], media_type="text/plain")


@router.post("/webhooks/{channel}")
async def hook(channel: Literal["instagram", "whatsapp"], request: Request):
    data = await request.body()
    key = os.getenv(
        "META_APP_SECRET" if channel == "whatsapp" else "INSTAGRAM_APP_SECRET", ""
    )
    if not key or not hmac.compare_digest(
        "sha256=" + hmac.digest(key.encode(), data, "sha256").hex(),
        request.headers.get("x-hub-signature-256", ""),
    ):
        fail()
    events = []
    for entry in json.loads(data).get("entry", []):
        if channel == "instagram":
            for e in entry.get("messaging", []):
                msg = e.get("message", {})
                if (
                    msg.get("text")
                    and not msg.get("is_echo")
                    and msg.get("mid")
                    and e["sender"]["id"] != entry["id"]
                ):
                    events.append(
                        (
                            entry["id"],
                            e["sender"]["id"],
                            msg["mid"],
                            msg["text"],
                            int(e["timestamp"]) // 1000,
                        )
                    )
        else:
            for change in entry.get("changes", []):
                v = change["value"]
                for e in v.get("messages", []):
                    if e.get("type") == "text":
                        events.append(
                            (
                                v["metadata"]["phone_number_id"],
                                e["from"],
                                e["id"],
                                e["text"]["body"],
                                int(e["timestamp"]),
                            )
                        )
    with engine().begin() as db:
        purge(db)
        for address, sender, mid, text, ts in events:
            if not now() - 86400 <= ts <= now() + 60:
                continue
            c = (
                db.execute(
                    select(C)
                    .where(C.c.remote == digest(channel + ":" + address))
                    .with_for_update()
                )
                .mappings()
                .first()
            )
            if not c or c.state != "Connected":
                continue
            u = row(db, accounts, accounts.c.id == c.owner)
            enqueue(
                db,
                u,
                channel,
                c.remote,
                {
                    "external": mid,
                    "thread": sender,
                    "sender": sender,
                    "text": text[:5000],
                    "truncated": len(text) > 5000,
                    "received": ts,
                },
            )
    return {"ok": True}
