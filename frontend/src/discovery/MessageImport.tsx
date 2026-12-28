import { ChatUpload, joinChat } from "./ChatUpload";
import { useState } from "react";
import type { Item } from "./service";
import { routeMessage, normalizeMessage } from "./intake";
export default function MessageImport({
  projects,
  open,
  create,
  update,
  busy,
}: {
  projects: Item[];
  open: (p: Item) => void;
  create: (v: Record<string, string>) => void;
  update: (p: Item, text: string) => void;
  busy: boolean;
}) {
  const [email, setEmail] = useState(""),
    [text, setText] = useState(""),
    [channel, setChannel] = useState("Gmail"),
    [review, setReview] = useState(false);
  const message = normalizeMessage(text);
  const { matches, kind, duplicate } = routeMessage(email, message, projects);
  return (
    <section className="panel">
      <h2>Import a client request</h2>
      <p>
        Paste a conversation or upload a screenshot. Your review stays in this
        tab until you choose a project action.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setReview(true);
        }}
        onChange={() => setReview(false)}
      >
        <label>
          Source
          <select value={channel} onChange={(e) => setChannel(e.target.value)}>
            {[
              "Gmail",
              "Instagram",
              "WhatsApp",
              "Other email",
              "Telegram",
              "Slack",
              "Other platform",
            ].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Client email for matching
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          Message from {channel}
          <textarea
            required
            maxLength={5000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <ChatUpload
          append={(addition) => {
            setText(joinChat(text, addition));
            setReview(false);
          }}
        />
        <button className="primary" disabled={!message}>
          Check message
        </button>
      </form>
      {review && (
        <>
          <h2 role="status">{kind}</h2>
          {duplicate ? (
            <button onClick={() => open(duplicate)}>
              Open existing project · {duplicate.title}
            </button>
          ) : (
            <>
              {kind === "Likely unrelated" && (
                <p>
                  This looks like spam or a personal message. Discard it unless
                  it belongs to a project.
                </p>
              )}
              {matches.map((p) => (
                <div key={p.id} className="actions">
                  <button onClick={() => open(p)}>Open {p.title}</button>
                  <button disabled={busy} onClick={() => update(p, message)}>
                    Review update for {p.title}
                  </button>
                </div>
              ))}
              <details open={kind === "New request"}>
                <summary>Create a separate project</summary>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = new FormData(e.currentTarget);
                    create({
                      email: email.trim(),
                      text: message,
                      title: String(v.get("title")),
                      client: String(v.get("client")),
                    });
                  }}
                >
                  <label>
                    Project name
                    <input required name="title" maxLength={100} />
                  </label>
                  <label>
                    Client or business name
                    <input required name="client" maxLength={100} />
                  </label>
                  <p>
                    This saves the request and client details. Check for
                    sensitive information before analysis.
                  </p>
                  <button className="primary" disabled={busy}>
                    Save and open for analysis
                  </button>
                </form>
              </details>
            </>
          )}
          <button
            onClick={() => {
              setText("");
              setEmail("");
              setReview(false);
            }}
          >
            Discard message
          </button>
        </>
      )}
    </section>
  );
}
