import { useEffect, useState } from "react";
import { useProject } from "../store/projectStore";
import CopyButton from "../components/brief/CopyButton";
import { api, describe, type Conversation, type Form } from "./service";
import Portal from "./Portal";

type Item = {
  id: string;
  client: string;
  expires: number;
  token: string;
  accepted?: boolean;
  reply?: Conversation;
  preview?: Form;
};
type Result = { items: Item[]; form: Form };

export default function GuestForms() {
  const { project, text } = useProject();
  const source = project?.sources[0]?.text ?? text;
  const [client, name] = useState("");
  const [draft, edit] = useState<{ form: Form; source: string }>();
  const [items, list] = useState<Item[]>([]);
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    api<Result>("guest-forms", { action: "list" }, controller.signal)
      .then((r) => {
        if (!controller.signal.aborted) list(r.items);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          warn("Could not load replies. Try Refresh responses.");
      });
    return () => controller.abort();
  }, []);
  async function act(action: string, id?: string) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      const result = await api<Result>(
        action === "preview" ? "generate-questions" : "guest-forms",
        {
          action,
          id,
          ...(action === "preview"
            ? { client, source, consent: true }
            : action === "approve" && draft
              ? {
                  source: draft.source,
                  client: draft.form.client,
                  generated: !!draft.form.generated,
                  labels: draft.form.questions.map((q) => q.label),
                }
              : {}),
        },
      );
      if (action === "preview") edit({ form: result.form, source });
      else {
        list(result.items);
        if (action === "approve") {
          edit(undefined);
          name("");
        }
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const form = draft?.form;
  return (
    <section className="hub guestStudio" aria-label="Guest questionnaires">
      <div className="panel">
        <h2>Client questionnaires</h2>
        <p>
          Share one form per client. Anyone with the link can submit once
          without signing in. Links and replies expire 24 hours after approval.
          Return to Guest Mode in this browser to see replies. Clearing cookies
          loses access.
        </p>
        <div className="actions">
          <button disabled={busy} onClick={() => act("list")}>
            Refresh responses
          </button>
        </div>
        {busy && <p role="status">Updating questionnaires…</p>}
        {error && <p role="alert">{error}</p>}
        {items.map((item) => {
          const url = location.origin + "/#guest=" + item.token;
          const message =
            "Please complete this project questionnaire before " +
            new Date(item.expires * 1000).toLocaleString() +
            " (" +
            Intl.DateTimeFormat().resolvedOptions().timeZone +
            "). " +
            url;
          return (
            <article
              key={item.id}
              className="panel"
              style={{ overflowWrap: "anywhere" }}
            >
              <h3>
                {item.client} ·{" "}
                {item.reply
                  ? "Response received"
                  : item.token
                    ? "Waiting for reply"
                    : "Ready to share"}
              </h3>
              <p>Expires {new Date(item.expires * 1000).toLocaleString()}</p>
              {item.reply ? (
                <>
                  <pre style={{ whiteSpace: "pre-wrap" }}>
                    {describe(item.reply)}
                  </pre>
                  {item.accepted ? (
                    <p>Responses approved</p>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => act("accept", item.id)}
                    >
                      Approve responses
                    </button>
                  )}
                  <CopyButton
                    label="Copy response"
                    text={describe(item.reply)}
                  />
                </>
              ) : item.preview ? (
                <>
                  <details>
                    <summary>Review approved questionnaire</summary>
                    <Portal preview={item.preview} />
                  </details>
                  <p>
                    Only share with the intended client. Approval activates the
                    link. You choose when to send it.
                  </p>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => act("release", item.id)}
                  >
                    Approve sharing and create link
                  </button>
                </>
              ) : (
                <>
                  <input
                    aria-label="Client link"
                    readOnly
                    value={url}
                    onFocus={(e) => e.target.select()}
                  />
                  <div className="actions">
                    <CopyButton label="Copy invitation link" text={url} />
                    <CopyButton label="Copy message" text={message} />
                    {typeof navigator.share === "function" && (
                      <button
                        onClick={() =>
                          navigator.share({ text: message }).catch((e) => {
                            if (e.name !== "AbortError")
                              warn("Use Copy invitation link instead.");
                          })
                        }
                      >
                        Share link
                      </button>
                    )}
                    <a
                      href={
                        "mailto:?subject=Project%20questionnaire&body=" +
                        encodeURIComponent(message)
                      }
                    >
                      Open email draft
                    </a>
                  </div>
                </>
              )}
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Revoke this link and permanently delete the questionnaire and any response?",
                    )
                  )
                    act("delete", item.id);
                }}
              >
                Delete questionnaire
              </button>
            </article>
          );
        })}
        {!form || !draft ? (
          <>
            {!source.trim() && (
              <p>Enter your client’s request above to create a form.</p>
            )}
            <label>
              Client or business name
              <input
                value={client}
                maxLength={80}
                onChange={(e) => name(e.target.value)}
              />
            </label>
            <p>
              Creating a questionnaire sends the request and business name to
              Groq or Cloudflare. Remove sensitive information first.
            </p>
            <button
              className="primary"
              disabled={busy || !client.trim() || !source.trim()}
              onClick={() => act("preview")}
            >
              Create questionnaire
            </button>
          </>
        ) : (
          <>
            <h3>Review questions for {form.client}</h3>
            <p>
              {form.generated
                ? "AI-generated questions. Review and edit before sharing."
                : "AI unavailable. These are standard questions. Discard and retry to generate with AI."}
            </p>
            {form.questions.map((q, i) => (
              <label key={q.id}>
                Question {i + 1}
                {q.when ? " · If the first answer is Yes" : ""}
                <input
                  value={q.label}
                  maxLength={260}
                  onChange={(e) =>
                    edit({
                      ...draft,
                      form: {
                        ...form,
                        questions: form.questions.map((x) =>
                          x === q ? { ...q, label: e.target.value } : x,
                        ),
                      },
                    })
                  }
                />
              </label>
            ))}
            <details>
              <summary>Preview client form</summary>
              <Portal key={JSON.stringify(form.questions)} preview={form} />
            </details>
            {source !== draft.source && (
              <p role="alert">
                The request changed. Discard this draft and create a new one.
              </p>
            )}
            <div className="actions">
              <button disabled={busy} onClick={() => edit(undefined)}>
                Discard draft
              </button>
              <button
                className="primary"
                disabled={
                  busy ||
                  source !== draft.source ||
                  form.questions.some((q) => !q.label.trim())
                }
                onClick={() => act("approve")}
              >
                Approve draft
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
