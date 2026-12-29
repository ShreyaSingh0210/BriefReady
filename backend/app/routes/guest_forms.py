"""Time-limited questionnaires. Only a browser cookie can retrieve replies."""

from typing import Literal

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, Field
from sqlalchemy import delete, insert, select, update

from app.database import engine, production
from app.database import guest_forms as forms
from app.design import design_mode
from app.discovery import classify, questionnaire
from app.intake import project_concepts, semantic
from app.routes.private import digest, fail, guard, now, read, seal, throttle, uid

router = APIRouter(prefix="/api/private", dependencies=[Depends(guard)])
cookie = "__Host-br-forms" if production else "br_forms"
ttl = 86400


class IntakeCheck(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    consent: Literal[True]


@router.post("/intake-check")
async def check_request(b: IntakeCheck, request: Request):
    from starlette.concurrency import run_in_threadpool

    await run_in_threadpool(throttle, "mail-intent:" + request.client.host, 30)
    verdict = await semantic(b.text, confirm_new=True)
    return {
        "new": verdict.classification == "NEW_PROJECT_REQUEST"
        and verdict.confidence >= 0.9,
        "classification": verdict.classification,
        "confidence": verdict.confidence,
    }


class Owner(BaseModel):
    action: Literal["list", "preview", "approve", "release", "delete", "accept"]
    id: str = Field("", max_length=80)
    source: str = Field("", max_length=5000)
    client: str = Field("", max_length=80)
    labels: list[str] = Field(default_factory=list, max_length=40)


def draft(b):
    text, name = b.source.strip(), b.client.strip()
    if not text or not name:
        fail("Enter a request and a client or business name.", 422)
    industry = classify(text)
    form = questionnaire(industry, text, name)
    for q in form["questions"]:
        q["kind"] = "select" if q["options"] else "text"
    concepts = project_concepts(industry, form["product"], text, name)
    form.update(
        client=name,
        title="Project questionnaire",
        industry=industry,
        designMode=design_mode(text),
        concepts=concepts,
        styles=[c["style"] for c in concepts],
        days=0,
        strict=False,
        designs=False,
        intro="Please share your project preferences.",
    )
    if b.action == "approve":
        if len(b.labels) != len(form["questions"]) or any(
            not 1 <= len(label.strip()) <= 260 for label in b.labels
        ):
            fail("Review all question labels.", 422)
        for q, label in zip(form["questions"], b.labels):
            q["label"] = label.strip()
    return form


@router.post("/guest-forms")
def owner(b: Owner, request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    secret = request.cookies.get(cookie)
    if b.action == "list" and not secret:
        return {"items": []}
    if b.action != "list":
        throttle("guest-form:" + request.client.host, 100)
    if b.action == "preview":
        return {"form": draft(b)}
    if not secret and b.action != "approve":
        fail()
    secret = secret or uid()
    browser = digest(secret)
    created = None
    c = forms.c
    with engine().begin() as db:
        db.execute(delete(forms).where(c.expires <= now()))
        owned = (c.browser == browser) & (c.expires > now())
        if b.action == "approve":
            if len(db.execute(select(c.id).where(owned).limit(10)).all()) >= 10:
                fail("Delete an older guest form first. Limit 10.", 409)
            created = uid()
            db.execute(
                insert(forms).values(
                    id=created,
                    browser=browser,
                    expires=now() + ttl,
                    body=seal({"form": draft(b)}),
                )
            )
            response.set_cookie(
                cookie,
                secret,
                max_age=ttl,
                httponly=True,
                secure=production,
                samesite="lax",
            )
        elif b.action in ("release", "delete", "accept"):
            where = owned & (c.id == b.id)
            if b.action == "accept":
                record = db.execute(
                    select(forms).where(where).with_for_update()
                ).first()
                if not record or not record.reply:
                    fail()
                db.execute(
                    update(forms)
                    .where(where)
                    .values(body=seal({**read(record.body), "accepted": True}))
                )
            elif b.action == "delete":
                if not db.execute(delete(forms).where(where)).rowcount:
                    fail()
            else:
                record = db.execute(
                    select(forms).where(where).with_for_update()
                ).first()
                if not record or record.invitation:
                    fail()
                token = uid()
                db.execute(
                    update(forms)
                    .where(where)
                    .values(
                        invitation=digest(token),
                        body=seal({**read(record.body), "token": token}),
                    )
                )
        items = []
        for r in db.execute(select(forms).where(owned).order_by(c.expires.desc())):
            data = read(r.body)
            items.append(
                {
                    "id": r.id,
                    "client": data["form"]["client"],
                    "expires": r.expires,
                    "token": "" if r.reply else data.get("token", ""),
                    "accepted": data.get("accepted", False),
                    "reply": read(r.reply),
                    "preview": None if r.invitation else data["form"],
                }
            )
        return {"items": items, "created": created}


class Visitor(BaseModel):
    action: Literal["open", "submit"]
    token: str = Field(min_length=40, max_length=80)
    answers: dict[str, str] = Field(default_factory=dict, max_length=40)
    feedback: str = Field("", max_length=320)
    choices: dict[str, str] = Field(default_factory=dict, max_length=8)


@router.post("/guest-client")
def visitor(b: Visitor, request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    throttle("guest-client:" + request.client.host, 240)
    c = forms.c
    available = (
        (c.invitation == digest(b.token)) & (c.expires > now()) & c.reply.is_(None)
    )
    with engine().begin() as db:
        r = db.execute(select(forms).where(available)).first()
        if not r:
            fail()
        form = read(r.body)["form"]
        if b.action == "open":
            return {"form": form, "expires": r.expires}
        qs = [
            q
            for q in form["questions"]
            if not q["when"] or b.answers.get("gate") == "Yes"
        ]
        if set(b.answers) != {q["id"] for q in qs}:
            fail("Review all questions.", 422)
        turns = []
        for q in qs:
            value = b.answers[q["id"]].strip()
            if (
                not value
                or len(value) > 300
                or (q["options"] and value not in q["options"])
            ):
                fail("Review the answer for " + q["label"], 422)
            turns.append({"id": q["id"], "question": q["label"], "answer": value})
        allowed = {"Palette", "Typography", "Favourite"} | (
            {"Layout", "Navigation"}
            if form["designMode"] == "website"
            else {"Mood", "Motif"}
        )
        if any(
            k not in allowed or v not in form["styles"] for k, v in b.choices.items()
        ):
            fail("Check your design choices.", 422)
        reply = seal({"turns": turns, "choices": b.choices, "feedback": b.feedback})
        if not db.execute(update(forms).where(available).values(reply=reply)).rowcount:
            fail()
        return {"received": True}
