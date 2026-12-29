export const sendScope = "https://www.googleapis.com/auth/gmail.send";
export type Session = {
  token: string;
  until: number;
  controller: AbortController;
};
export type Mail = {
  id: string;
  sender: string;
  subject: string;
  text: string;
};
export const testSubject = "BriefReady judge test";
export const testText =
  "Hello, we need a website for North Pier Boat Repairs. Please build a mobile booking form, a services page and a gallery of finished projects. Our budget is USD 3000. We want to launch by June 30. What else do you need from us?";
export function address(value: string) {
  const match = /^(?:[^<>,\r\n]*<([^<>]+)>|([^<>]+))$/.exec(value.trim());
  const email = (match?.[1] || match?.[2] || "").toLowerCase();
  if (
    !/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) ||
    email.length > 254
  )
    throw Error("A single valid sender address is required.");
  return email;
}
export function rawMail(
  from: string,
  to: string,
  subject: string,
  text: string,
) {
  if (/[\r\n]/.test(subject)) throw Error("Invalid subject.");
  const content = [
    "From: " + address(from),
    "To: " + address(to),
    "Subject: " + subject,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    btoa(String.fromCharCode(...new TextEncoder().encode(text)))
      .match(/.{1,76}/g)
      ?.join("\r\n"),
  ].join("\r\n");
  return btoa(content)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
export async function gmail(session: Session, path: string, raw?: string) {
  if (
    !session.token ||
    session.controller.signal.aborted ||
    Date.now() >= session.until
  )
    throw Error("Reconnect Gmail to continue.");
  const response = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/" + path,
    {
      method: raw ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + session.token,
        ...(raw ? { "Content-Type": "application/json" } : {}),
      },
      ...(raw ? { body: JSON.stringify({ raw }) } : {}),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([
        session.controller.signal,
        AbortSignal.timeout(20000),
      ]),
    },
  );
  if (!response.ok)
    throw Error(
      raw
        ? "Gmail did not confirm sending. Check Sent before trying again."
        : "Gmail access failed. Check permissions and reconnect.",
    );
  return response.json();
}
export async function sendMail(
  session: Session,
  from: string,
  to: string,
  subject: string,
  text: string,
) {
  const sent = await gmail(
    session,
    "messages/send",
    rawMail(from, to, subject, text),
  );
  if (!sent.id) throw Error("Delivery unknown. Check Gmail Sent.");
  return sent.id as string;
}
export function eligible(
  headers: { name: string; value: string }[],
  text: string,
) {
  const get = (k: string) =>
    headers.find((h) => h.name.toLowerCase() === k)?.value || "";
  if (
    [
      "in-reply-to",
      "references",
      "list-unsubscribe",
      "list-id",
      "auto-submitted",
      "precedence",
    ].some(get) ||
    /^(re|fw|fwd):/i.test(get("subject")) ||
    /\b(unsubscribe|opt out|do not contact|do not email|mailer-daemon|no-?reply)\b/i.test(
      get("from") + " " + text,
    )
  )
    return "";
  const sender = address(get("from"));
  if (get("reply-to") && address(get("reply-to")) !== sender) return "";
  return sender;
}
