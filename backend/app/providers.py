"""Provider transports. No browser tokens, attachment downloads or link following."""

import base64
import os
import re
import time
from email.message import EmailMessage
from email.utils import parseaddr
from html.parser import HTMLParser
from urllib.parse import urlencode

import httpx

GOOGLE = "https://oauth2.googleapis.com/token"
GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me"
READ = "https://www.googleapis.com/auth/gmail.readonly"
SEND = "https://www.googleapis.com/auth/gmail.send"
env = os.getenv


class ProviderError(Exception):
    pass


def call(method, url, token="", **kwargs):
    try:
        response = httpx.request(
            method,
            url,
            timeout=10,
            follow_redirects=False,
            headers={"Authorization": "Bearer " + token} if token else {},
            **kwargs,
        )
        if response.status_code == 404:
            raise ProviderError("History expired")
        if response.status_code == 429:
            raise ProviderError("Rate limited")
        if response.status_code in (400, 401, 403):
            raise ProviderError("Authorization required")
        if not response.is_success:
            raise ProviderError("Provider unavailable")
        return response.json()
    except (httpx.HTTPError, ValueError):
        raise ProviderError("Provider unavailable") from None


def configured(channel):
    keys = {
        "gmail": ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI"],
        "instagram": [
            "INSTAGRAM_APP_ID",
            "INSTAGRAM_APP_SECRET",
            "INSTAGRAM_REDIRECT_URI",
            "META_WEBHOOK_VERIFY_TOKEN",
        ],
        "whatsapp": [
            "WHATSAPP_PHONE_NUMBER_ID",
            "WHATSAPP_TEST_ACCESS_TOKEN",
            "META_APP_SECRET",
            "META_WEBHOOK_VERIFY_TOKEN",
            "WHATSAPP_WORKSPACE_ID",
        ],
    }[channel]
    return all(env(k) for k in keys)


def auth_url(channel, state, send):
    if channel == "gmail":
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(
            {
                "client_id": env("GOOGLE_CLIENT_ID"),
                "redirect_uri": env("GOOGLE_REDIRECT_URI"),
                "response_type": "code",
                "scope": READ + (" " + SEND if send else ""),
                "access_type": "offline",
                "prompt": "consent",
                "state": state,
            }
        )
    return "https://www.instagram.com/oauth/authorize?" + urlencode(
        {
            "client_id": env("INSTAGRAM_APP_ID"),
            "redirect_uri": env("INSTAGRAM_REDIRECT_URI"),
            "response_type": "code",
            "scope": "instagram_business_basic,instagram_business_manage_messages",
            "state": state,
        }
    )


def google(data):
    return call(
        "POST",
        GOOGLE,
        data=dict(
            client_id=env("GOOGLE_CLIENT_ID"),
            client_secret=env("GOOGLE_CLIENT_SECRET"),
            **data,
        ),
    )


def exchange(channel, code):
    if channel == "gmail":
        info = google(
            {
                "code": code,
                "redirect_uri": env("GOOGLE_REDIRECT_URI"),
                "grant_type": "authorization_code",
            }
        )
        if not info.get("refresh_token") or READ not in info["scope"].split():
            raise ProviderError("Reconnect with offline access")
        profile = call("GET", GMAIL + "/profile", info["access_token"])
        return {
            "address": profile["emailAddress"].lower(),
            "cursor": profile["historyId"],
            "refresh": info["refresh_token"],
            "send": SEND in info["scope"].split(),
            "started": int(time.time()),
        }
    short = call(
        "POST",
        "https://api.instagram.com/oauth/access_token",
        data={
            "client_id": env("INSTAGRAM_APP_ID"),
            "client_secret": env("INSTAGRAM_APP_SECRET"),
            "grant_type": "authorization_code",
            "redirect_uri": env("INSTAGRAM_REDIRECT_URI"),
            "code": code,
        },
    )
    token = call(
        "GET",
        "https://graph.instagram.com/access_token",
        params={
            "grant_type": "ig_exchange_token",
            "client_secret": env("INSTAGRAM_APP_SECRET"),
            "access_token": short["access_token"],
        },
    )
    info = call(
        "GET",
        "https://graph.instagram.com/v26.0/me",
        token["access_token"],
        params={"fields": "user_id,username"},
    )
    account = str(info["user_id"])
    call(
        "POST",
        f"https://graph.instagram.com/v26.0/{account}/subscribed_apps",
        token["access_token"],
        data={"subscribed_fields": "messages"},
    )
    return {
        "address": account,
        "access": token["access_token"],
        "expires": int(time.time()) + token["expires_in"],
    }


def access(secret):
    return google({"refresh_token": secret["refresh"], "grant_type": "refresh_token"})[
        "access_token"
    ]


class Plain(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = False

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script"):
            self.skip = True

    def handle_endtag(self, tag):
        if tag in ("style", "script"):
            self.skip = False

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def parse_mail(m, secret, config):
    labels = set(m.get("labelIds", []))
    if (
        labels
        & {
            "SENT",
            "TRASH",
            "SPAM",
            "DRAFT",
            "CATEGORY_PROMOTIONS",
            "CATEGORY_SOCIAL",
            "CATEGORY_UPDATES",
            "CATEGORY_FORUMS",
        }
        or config.get("label", "INBOX") not in labels
    ):
        return
    p = m["payload"]
    headers = {h["name"].lower(): h["value"] for h in p.get("headers", [])}
    name, sender = parseaddr(headers.get("from", ""))
    sender = sender.lower()
    if (
        not sender
        or sender == secret["address"]
        or sender in config.get("block", [])
        or (config.get("allow") and sender not in config["allow"])
    ):
        return
    if any(
        k in headers
        for k in ("list-id", "list-unsubscribe", "auto-submitted", "precedence")
    ) or re.search("mailer-daemon|postmaster|no-?reply", sender):
        return
    received = int(m["internalDate"]) // 1000
    if received < secret["started"] - config.get("history", 0) * 86400:
        return
    plain, html, files = [], [], []

    def visit(part):
        if part.get("filename"):
            files.append(part["filename"][:128])
            return
        for sub in part.get("parts", []):
            visit(sub)
        data = part.get("body", {}).get("data", "")
        if (
            data
            and len(data) <= 200000
            and part.get("mimeType") in ("text/plain", "text/html")
        ):
            value = base64.urlsafe_b64decode(data + "==").decode(errors="replace")
            if part["mimeType"] == "text/plain":
                plain.append(value)
            else:
                parser = Plain()
                parser.feed(value)
                html.extend(parser.parts)

    visit(p)
    text = "\n".join(plain or html).strip()
    if not text:
        return
    return {
        "external": m["id"],
        "thread": m["threadId"],
        "sender": sender,
        "name": name,
        "subject": headers.get("subject", "")[:250],
        "reply": parseaddr(headers.get("reply-to", ""))[1],
        "reference": headers.get("message-id", ""),
        "text": text[:5000],
        "truncated": len(text) > 5000,
        "received": received,
        "attachments": files[:12],
    }


def sync(secret, config):
    token = access(secret)

    def get(path, **params):
        return call("GET", GMAIL + path, token, params=params)

    profile = get("/profile")
    if profile["emailAddress"].lower() != secret["address"]:
        raise ProviderError("Reconnect account")
    ids = []
    fallback = secret.get("resync", False)
    if not fallback:
        try:
            data = get(
                "/history",
                startHistoryId=secret["cursor"],
                historyTypes=["messageAdded", "labelAdded"],
                maxResults=20,
                pageToken=secret.get("page"),
            )
            for event in data.get("history", []):
                for item in event.get("messagesAdded", []) + event.get(
                    "labelsAdded", []
                ):
                    ids.append(item["message"]["id"])
        except ProviderError as exc:
            if str(exc) != "History expired":
                raise
            fallback = True
    if fallback:
        if not secret.get("resync_page"):
            secret["resync_cursor"] = profile["historyId"]
            secret["after"] = max(
                secret["started"] - config.get("history", 0) * 86400,
                int(time.time()) - 7 * 86400,
            )
        data = get(
            "/messages",
            q="after:" + str(secret["after"]),
            pageToken=secret.get("resync_page"),
            labelIds=config.get("label", "INBOX"),
            maxResults=25,
        )
        ids = [x["id"] for x in data.get("messages", [])]
        secret["resync_page"] = data.get("nextPageToken")
        secret["resync"] = bool(secret["resync_page"])
    result = []
    for message_id in dict.fromkeys(ids):
        try:
            item = parse_mail(
                get("/messages/" + message_id, format="full"), secret, config
            )
            if item:
                result.append(item)
        except ProviderError as exc:
            if str(exc) != "History expired":
                raise
    secret["page"] = None if fallback else data.get("nextPageToken")
    if not secret["page"] and not secret.get("resync"):
        secret["cursor"] = (
            secret.pop("resync_cursor") if fallback else data["historyId"]
        )
    return result


def send(channel, secret, source, body):
    if channel == "gmail":
        msg = EmailMessage()
        msg["To"] = source["sender"]
        msg["Subject"] = source["subject"]
        if source["reference"]:
            msg["In-Reply-To"] = source["reference"]
            msg["References"] = source["reference"]
        msg.set_content(body)
        return call(
            "POST",
            GMAIL + "/messages/send",
            access(secret),
            json={
                "threadId": source["thread"],
                "raw": base64.urlsafe_b64encode(msg.as_bytes()).decode(),
            },
        )["id"]
    if channel == "instagram":
        return call(
            "POST",
            f"https://graph.instagram.com/v26.0/{secret['address']}/messages",
            secret["access"],
            json={"recipient": {"id": source["sender"]}, "message": {"text": body}},
        )["message_id"]
    raise ProviderError("Blocked by cost policy")
