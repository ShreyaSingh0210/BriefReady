import { useState, useEffect, useRef } from "react";
import { api, type Conversation, describe } from "./service";
import Portal from "./Portal";
import { sendMail, type Session } from "./gmailAutomation";
import type { Candidate, AccountContext } from "./AutoInbox";

type Stored = {
  id: string;
  token: string;
  reply?: Conversation;
  accepted?: boolean;
};
type Result = { created?: string; items: Stored[] };
type Approved = { id: string; version?: string; message?: string };
type Props = Pick<AccountContext, "guest" | "open"> & {
  row: Candidate;
  sending: () => Promise<{ session: Session; from: string }>;
};
export function AutoDraft({ row, guest, sending, open }: Props) {
  const [form, edit] = useState(row.form);
  const [authorization, approve] = useState<Approved>();
  const [sent, mark] = useState(false);
  const [unknown, lock] = useState(false);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [reply, show] = useState<Stored>();
  const applying = useRef(false);
  const projectId = useRef("");
  const saved = useRef("");
  const guestId = guest ? authorization?.id : "";
  const recipient = row.sender;
  const title = row.subject.slice(0, 90).trim() || "Gmail request";
  const summary =
    row.project.requirements
      .map((r) => r.title + " · " + r.status + (r.value ? " · " + r.value : ""))
      .join("\n") || row.project.projectType;
  useEffect(() => {
    if (!guestId || !sent || reply?.reply) return;
    let alive = true;
    const check = async () => {
      try {
        const { items } = await api<Result>("guest-forms", { action: "list" });
        if (alive) show(items.find((i) => i.id === guestId));
      } catch {
        if (alive) warn("Could not check replies. Use Refresh responses.");
      }
    };
    void check();
    const timer = setInterval(() => void check(), 20000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [guestId, sent, reply?.reply]);
  async function act(action: "approve" | "send" | "accept") {
    if (applying.current) return;
    applying.current = true;
    wait(true);
    warn("");
    try {
      if (action === "approve") {
        if (guest) {
          const result = await api<Result>("guest-forms", {
            action: "approve",
            source: row.text,
            client: form.client,
            generated: !!form.generated,
            labels: form.questions.map((q) => q.label),
          });
          if (!result.created) throw Error("Could not verify the saved form.");
          approve({ id: result.created });
        } else {
          if (!projectId.current) {
            const p = await api<{ id: string }>("workspace", {
              action: "create",
              title,
              text: row.text,
              email: recipient,
              client: form.client,
            });
            projectId.current = p.id;
          }
          const id = projectId.current;
          const content = {
            questions: form.questions,
            concepts: form.concepts,
            intro: form.intro,
            brief: summary.slice(0, 16000),
            hours: 48,
            strict: false,
          };
          const { version } = await api<{ version: string }>("studio", {
            action: "save",
            id,
            version: saved.current,
            content,
          });
          saved.current = version;
          const result = await api<{ message: string }>("studio", {
            action: "approve",
            id,
            version,
            content,
          });
          approve({ id, version, message: result.message });
        }
      } else if (action === "send" && authorization && !sent && !unknown) {
        const auth = await sending();
        if (row.test && recipient !== auth.from)
          throw Error("The test can only go to your own Gmail.");
        let message = authorization.message;
        if (guest) {
          const { items } = await api<Result>("guest-forms", {
            action: "release",
            id: authorization.id,
          });
          const item = items.find((i) => i.id === authorization.id);
          if (!item?.token) throw Error("This invitation is no longer active.");
          message =
            "Please complete this one-use questionnaire within 24 hours of approval. Do not forward this private link.\n\n" +
            location.origin +
            "/#guest=" +
            item.token;
        } else {
          await api("studio", {
            action: "release",
            id: authorization.id,
            version: authorization.version,
            recipient,
            mode: "manual",
            message,
          });
        }
        lock(true);
        await sendMail(
          auth.session,
          auth.from,
          recipient,
          "BriefReady questionnaire",
          message!,
        );
        mark(true);
      } else if (action === "accept" && guestId) {
        const { items } = await api<Result>("guest-forms", {
          action: "accept",
          id: guestId,
        });
        show(items.find((i) => i.id === guestId));
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
      applying.current = false;
    }
  }
  return (
    <article>
      <h3>{row.test ? "Test request" : title}</h3>
      <p>From {recipient}</p>
      <p>
        {form.generated
          ? "AI-generated questions. Review before approving."
          : "AI question generation unavailable. Review the standard questions before approving."}
      </p>
      <details open>
        <summary>Requirements and open questions</summary>
        <pre style={{ whiteSpace: "pre-wrap" }}>{summary}</pre>
        {row.project.questions.map((q) => (
          <p key={q.id}>{q.text}</p>
        ))}
      </details>
      {guest ? (
        <p>
          This temporary form accepts one reply from anyone with the link.
          Return in this browser within 24 hours of approval.
        </p>
      ) : (
        <p>
          Approval saves the project in Clients. The client must verify their
          email to reply.
        </p>
      )}
      {!authorization ? (
        <>
          <details>
            <summary>Edit questions</summary>
            {form.questions.map((q, i) => (
              <label key={q.id}>
                Question {i + 1}
                <input
                  value={q.label}
                  disabled={busy}
                  maxLength={260}
                  onChange={(e) =>
                    edit({
                      ...form,
                      questions: form.questions.map((x) =>
                        x === q ? { ...q, label: e.target.value } : x,
                      ),
                    })
                  }
                />
              </label>
            ))}
          </details>
          <details>
            <summary>Preview questionnaire</summary>
            <Portal preview={form} key={JSON.stringify(form.questions)} />
          </details>
          <button
            type="button"
            disabled={busy || form.questions.some((q) => !q.label.trim())}
            onClick={() => act("approve")}
          >
            Approve form
          </button>
        </>
      ) : sent ? (
        <>
          <p role="status">Gmail accepted the invitation to {recipient}.</p>
          {guest ? (
            reply?.reply ? (
              <>
                <pre style={{ whiteSpace: "pre-wrap" }}>
                  {describe(reply.reply)}
                </pre>
                {reply.accepted ? (
                  <p>Responses approved</p>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => act("accept")}
                  >
                    Approve responses
                  </button>
                )}
              </>
            ) : (
              <p>Waiting for a response…</p>
            )
          ) : (
            <button type="button" onClick={() => open(authorization.id)}>
              Review client project
            </button>
          )}
        </>
      ) : unknown ? (
        <p role="alert">
          Delivery unconfirmed. Check Gmail Sent. No automatic retry.
        </p>
      ) : (
        <>
          <p>To {recipient} · Subject “BriefReady questionnaire”</p>
          <p>
            {authorization.message ||
              "Please complete this one-use questionnaire within 24 hours of approval. Do not forward this private link. [Private link]"}
          </p>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => act("send")}
          >
            Approve and send with Gmail
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}
