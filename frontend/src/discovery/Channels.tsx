import { gmailAvailable, GmailPicker } from "./GmailPicker";
import { EmailImport } from "./EmailImport";
import CopyButton from "../components/brief/CopyButton";
import { useState, useEffect } from "react";
import { Mail, MessageCircle, Camera, Webhook } from "lucide-react";
import { api, type Item } from "./service";
const labels = [
  "NEW_PROJECT_REQUEST",
  "EXISTING_PROJECT_UPDATE",
  "QUESTIONNAIRE_RESPONSE",
  "GENERAL_BUSINESS_INQUIRY",
  "PERSONAL_OR_UNRELATED",
  "SPAM_OR_PROMOTION",
  "UNCERTAIN",
];
type Message = {
  attachments?: string[];
  truncated?: boolean;
  id: string;
  sender: string;
  name?: string;
  subject?: string;
  thread: string;
  channel: string;
  received: number;
  status: string;
  text: string;
  related: string | null;
  sandbox: boolean;
  verdict: {
    classification: string;
    confidence: number;
    reason: string;
    quote: string;
  };
};
type Connection = {
  identity?: string;
  canSend: boolean;
  channel: string;
  state: string;
  configured: boolean;
  last: number | null;
  config?: {
    interval: number;
    label: string;
    allow: string[];
    block: string[];
  };
};
const names: Record<string, string> = {
  gmail: "Gmail",
  instagram: "Instagram",
  whatsapp: "WhatsApp Business",
  webhook: "Incoming webhook",
};
const examples = [
  "Hi, I own a cafe called Bean House. I need a website that shows our menu and allows customers to reserve tables. I prefer warm colors.",
  "We need a fashion website for our clothing collection with size filters and product galleries.",
  "Limited-time offer! Buy now!",
  "Can you make this?",
  "Hello, how are you?",
];
export function Channels({
  manage,
  guest,
  onMail,
  historyDays,
  initialFilter,
  navigate,
  openInbox,
  projects,
  onProject,
}: {
  manage: boolean;
  onMail?: (text: string) => void;
  guest?: (text: string) => void;
  historyDays: number;
  initialFilter: string;
  navigate: (page: string) => void;
  openInbox: (channel: string) => void;
  projects: Item[];
  onProject: (id: string, message?: string) => Promise<void>;
}) {
  const [data, set] = useState<{
      connections: Connection[];
      messages: Message[];
    }>(),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [selected, pick] = useState<string[]>([]),
    [filter, choose] = useState(initialFilter),
    [example, change] = useState(examples[0]);
  const [hookKey, showKey] = useState("");
  const endpoint = guest ? "guest-channels" : "channels";
  const readAction = manage ? "summary" : "list";
  useEffect(() => {
    let active = true;
    api<NonNullable<typeof data>>(endpoint, { action: readAction })
      .then((v) => {
        if (active) set(v);
      })
      .catch((e) => warn(e.message));
    return () => {
      active = false;
    };
  }, [readAction, endpoint]);
  const [query, search] = useState(""),
    [day, date] = useState(""),
    [activeThread, show] = useState("");
  const cards = data?.connections.filter(
    (c) =>
      !(
        gmailAvailable &&
        (guest || onMail) &&
        c.channel === "gmail" &&
        !c.configured
      ),
  );
  const messages = data?.messages || [];
  const filtered = messages.filter(
    (m) =>
      ["All", m.channel, m.status, m.verdict.classification].includes(filter) &&
      [m.name, m.subject, m.sender, m.text]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!day || new Date(m.received * 1000).toLocaleDateString("sv-SE") === day),
  );
  const threads = [
    ...new Map([...filtered].reverse().map((m) => [m.thread, m])).values(),
  ].sort((a, b) => b.received - a.received);
  const focus = threads.find((m) => m.thread === activeThread) || threads[0];
  const thread = messages
    .filter((m) => m.thread === focus?.thread)
    .sort((a, b) => a.received - b.received || a.id.localeCompare(b.id));
  const chosen = thread.filter((m) => selected.includes(m.id));
  async function run(action: string, values: Record<string, unknown> = {}) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      const project = action === "import" || action === "link";
      const result = await api<{
        webhookKey?: string;
        url?: string;
        warning?: string;
        id: string;
        text: string;
      }>(project ? "studio" : endpoint, { action, ...values });
      if (result.webhookKey) showKey(result.webhookKey);
      if (action === "disconnect" && values.channel === "webhook") showKey("");
      if (result.url) {
        location.assign(result.url);
        return;
      }
      if (project) {
        await onProject(result.id, action === "link" ? result.text : undefined);
        return;
      }
      if (result.warning) warn(result.warning);
      pick([]);
      if (action === "sandbox") {
        show("");
        search("");
        date("");
        choose("All");
      }
      set(await api(endpoint, { action: readAction }));
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section>
      <h1>{manage ? "Integrations" : "Conversation Inbox"}</h1>
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Working…</p>}
      <div className="actions">
        <button disabled={busy} onClick={() => run(readAction)}>
          {manage ? "Refresh plugins" : "Refresh inbox"}
        </button>
        {manage ? (
          <button onClick={() => openInbox("All")}>
            Open conversation inbox
          </button>
        ) : (
          <button onClick={() => navigate("Integrations")}>+ Add plugin</button>
        )}
      </div>
      {manage ? (
        <>
          <p>
            Plugins are optional. Server connections import eligible messages
            into your private inbox. AI receives nothing until you select
            messages and approve analysis. Only select messages you have
            permission to process.{" "}
            {guest
              ? "Guest access expires after 30 minutes. Imported messages are encrypted and cleaned up on subsequent requests. Sending is disabled."
              : "Imported messages are encrypted and expire according to your retention period. Selected requests stay in projects until deleted. Collection never authorizes sending."}
          </p>
          {!historyDays && (
            <div className="panel">
              <p>
                To connect a plugin, choose a conversation history period in
                Settings. You can paste or upload a chat without connecting.
              </p>
              <button onClick={() => navigate("Settings")}>
                Open settings
              </button>
            </div>
          )}
          {!!data?.connections.some((c) => c.config) && (
            <button onClick={() => run("pauseAll")}>
              Pause all connections
            </button>
          )}
          {(guest || onMail) && <EmailImport append={(guest || onMail)!} />}
          {gmailAvailable && (guest || onMail) && (
            <GmailPicker append={(guest || onMail)!} />
          )}
          <div className="providerGrid">
            {cards?.map((c) => (
              <form
                className="panel"
                key={c.channel + c.state}
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget);
                  const list = (k: string) =>
                    String(v.get(k) || "")
                      .split(",")
                      .map((x) => x.trim())
                      .filter(Boolean);
                  void run(
                    (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                      "value",
                    ) || "connect",
                    {
                      channel: c.channel,
                      consent: v.has("consent"),
                      sending: v.has("sending"),
                      interval: Number(v.get("interval") || 300),
                      label: v.get("label") || "INBOX",
                      history: Number(v.get("history") || 0),
                      allow: list("allow"),
                      block: list("block"),
                    },
                  );
                }}
              >
                <div className="row">
                  <h2>
                    {c.channel === "webhook" ? (
                      <Webhook />
                    ) : c.channel === "gmail" ? (
                      <Mail />
                    ) : c.channel === "instagram" ? (
                      <Camera />
                    ) : (
                      <MessageCircle />
                    )}
                    {c.channel === "gmail" ? (
                      <>
                        Email · <span>Gmail</span>
                      </>
                    ) : (
                      names[c.channel]
                    )}
                  </h2>
                </div>
                <button type="button" onClick={() => openInbox(c.channel)}>
                  Open {names[c.channel]} inbox
                </button>
                {c.channel === "webhook" && c.identity && (
                  <>
                    <label>
                      Endpoint
                      <input
                        readOnly
                        value={
                          new URL(
                            (import.meta.env.VITE_API_URL || "/api").replace(
                              /\/+$/,
                              "",
                            ) +
                              "/incoming/" +
                              c.identity,
                            location.origin,
                          ).href
                        }
                        onFocus={(e) => e.target.select()}
                      />
                    </label>
                    {hookKey && (
                      <>
                        <label>
                          Private key · copy before leaving
                          <input
                            type="password"
                            readOnly
                            autoComplete="off"
                            value={hookKey}
                            onFocus={(e) => e.target.select()}
                          />
                        </label>
                        <CopyButton label="Copy private key" text={hookKey} />
                        <button type="button" onClick={() => showKey("")}>
                          Hide key permanently
                        </button>
                      </>
                    )}
                    <details>
                      <summary>Setup instructions</summary>
                      <p>
                        Use a trusted connector that can POST JSON with a Bearer
                        token. Set the token to your private key. Include
                        external (unique message ID), sender, thread and text as
                        strings. Disconnect and reconnect to replace a lost key.
                      </p>
                    </details>
                  </>
                )}
                {c.identity && c.channel !== "webhook" && (
                  <p>
                    {c.identity} ·{" "}
                    {c.canSend ? "Approved replies enabled" : "Incoming only"}
                  </p>
                )}
                <strong>{c.state}</strong>
                <p>
                  {c.channel === "webhook"
                    ? "Receive text from other platforms using a compatible connector. Incoming only."
                    : c.channel === "gmail"
                      ? "Google authorization required. Read-only inbox access. Sending permission is separate."
                      : c.channel === "instagram"
                        ? "Business or Creator account and Meta messaging approval required. Replies require an open 24-hour window."
                        : "Requires an assigned WhatsApp Business Cloud API number. Incoming text only. Personal chats stay in WhatsApp."}
                </p>
                {guest && c.channel === "whatsapp" && (
                  <button
                    type="button"
                    onClick={() => navigate("Message review")}
                  >
                    Import WhatsApp chat
                  </button>
                )}
                {!c.configured && (
                  <p>
                    Provider setup required. You can paste or upload
                    conversations now.
                  </p>
                )}
                {c.last && (
                  <p>Last check {new Date(c.last * 1000).toLocaleString()}</p>
                )}
                {c.configured &&
                  historyDays > 0 &&
                  !(c.channel === "webhook" && c.config) && (
                    <>
                      {c.channel === "gmail" && (
                        <>
                          <label>
                            Sync interval
                            <select
                              name="interval"
                              defaultValue={c.config?.interval || 300}
                            >
                              {[120, 300, 900].map((n) => (
                                <option value={n} key={n}>
                                  {n / 60} minutes
                                </option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Gmail label ID
                            <input
                              name="label"
                              defaultValue={c.config?.label || "INBOX"}
                            />
                          </label>
                          <label>
                            Initial import
                            <select name="history">
                              <option value="0">New messages only</option>
                              <option value="1">Last day</option>
                              <option value="7">Last week</option>
                            </select>
                          </label>
                          {["allow", "block"].map((k) => (
                            <label key={k}>
                              {k} addresses, comma separated
                              <input
                                name={k}
                                defaultValue={c.config?.[
                                  k as "allow" | "block"
                                ]?.join(",")}
                              />
                            </label>
                          ))}
                          {!guest && (
                            <label>
                              <input type="checkbox" name="sending" />
                              Request permission for individually approved Gmail
                              replies
                            </label>
                          )}
                        </>
                      )}
                      <label>
                        <input name="consent" type="checkbox" required />I
                        authorize importing and storing eligible messages.
                      </label>
                      <button value="connect">
                        {c.channel === "webhook"
                          ? "Create incoming webhook"
                          : c.config
                            ? "Reconnect"
                            : "Connect"}
                      </button>
                      {!guest && c.config && c.channel === "gmail" && (
                        <button value="configure">Save sync settings</button>
                      )}
                    </>
                  )}
                {c.config && (
                  <div className="actions">
                    {[
                      c.state === "Paused" ? "resume" : "pause",
                      ...(c.channel === "webhook" ? [] : ["sync"]),
                      "disconnect",
                    ].map((a) => (
                      <button
                        type="button"
                        key={a}
                        onClick={() => {
                          if (
                            a !== "disconnect" ||
                            confirm(
                              "Disconnect and remove unselected messages?",
                            )
                          )
                            void run(a, { channel: c.channel });
                        }}
                      >
                        {a === "sync" ? "Test and sync" : a}
                      </button>
                    ))}
                  </div>
                )}
              </form>
            ))}
          </div>
          <div className="panel pluginManual">
            <h2>Other communication platforms</h2>
            <p>
              Import a chat from another email service, Telegram, Slack or any
              other app using pasted text, a .txt export or screenshots.
            </p>
            <button onClick={() => navigate("Message review")}>
              Paste or upload chat
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            Choose one conversation and check the messages to keep. AI analysis
            requires separate approval.
          </p>
          {data?.connections
            .filter(
              (c) =>
                c.config &&
                c.channel !== "webhook" &&
                c.state !== "Paused" &&
                (filter === "All" || filter === c.channel),
            )
            .map((c) => (
              <button
                key={c.channel}
                disabled={busy}
                onClick={() => run("sync", { channel: c.channel })}
              >
                Sync {names[c.channel]}
              </button>
            ))}
          {!guest && (
            <details className="panel">
              <summary>Sandbox · simulate a client message</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(
                    "sandbox",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <p>
                  Fictional data only. No real delivery. Enable conversation
                  history in Settings first.
                </p>
                <label>
                  Simulated channel
                  <select name="channel">
                    {Object.entries(names).map(([k, n]) => (
                      <option value={k} key={k}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Test identity
                  <input
                    type="email"
                    required
                    name="email"
                    defaultValue="sample@example.com"
                  />
                </label>
                <label>
                  Example
                  <select onChange={(e) => change(e.target.value)}>
                    {examples.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Simulated message
                  <textarea
                    name="text"
                    value={example}
                    onChange={(e) => change(e.target.value)}
                    maxLength={5000}
                  />
                </label>
                <button disabled={busy}>Simulate incoming message</button>
              </form>
            </details>
          )}
          <div className="inboxTools">
            <label>
              Search conversations
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  search(e.target.value);
                  pick([]);
                }}
                placeholder="Client, subject or message"
              />
            </label>
            <label>
              Received on
              <input
                type="date"
                value={day}
                onChange={(e) => {
                  date(e.target.value);
                  pick([]);
                }}
              />
            </label>
            <label>
              Filter
              <select
                value={filter}
                onChange={(e) => {
                  choose(e.target.value);
                  pick([]);
                }}
              >
                {[
                  "All",
                  ...Object.keys(names),
                  "Needs review",
                  "Ignored",
                  "Selected",
                  ...labels,
                ].map((k) => (
                  <option key={k} value={k}>
                    {names[k] || k.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!data && busy === false && !error && (
            <p role="status">Loading inbox…</p>
          )}
          {!!data && !data.messages.length && (
            <p>No messages yet. Connect an account or import a chat.</p>
          )}
          <div className="mailGrid">
            <div>
              {threads.map((m) => (
                <button
                  key={m.thread}
                  aria-pressed={m.thread === focus?.thread}
                  className="mailChoice"
                  onClick={() => {
                    pick([]);
                    show(m.thread);
                    document.getElementById("thread")?.scrollIntoView();
                  }}
                >
                  <small>
                    {names[m.channel]} ·{" "}
                    {new Date(m.received * 1000).toLocaleDateString()}
                  </small>
                  <strong>{m.name || m.sender}</strong>
                  <p>{m.subject || m.text.slice(0, 62)}</p>
                  <small>
                    {m.related ? "Linked project" : m.status} ·{" "}
                    {messages.filter((x) => x.thread === m.thread).length}{" "}
                    {messages.filter((x) => x.thread === m.thread).length === 1
                      ? "message"
                      : "messages"}
                  </small>
                </button>
              ))}
              {!threads.length && messages.length > 0 && (
                <p>No conversations match.</p>
              )}
            </div>
            <div id="thread">
              {focus && (
                <>
                  <h2>{focus.name || focus.sender}</h2>
                  <small>
                    {thread.length} incoming{" "}
                    {thread.length === 1 ? "message" : "messages"} ·{" "}
                    {names[focus.channel]}
                  </small>
                  <button
                    onClick={() =>
                      pick(
                        thread
                          .filter((x) => !x.related && !x.truncated)
                          .map((x) => x.id),
                      )
                    }
                  >
                    Select entire conversation
                  </button>
                </>
              )}
              {thread.map((m) => (
                <article className="panel" key={m.id}>
                  <small>
                    {m.sandbox ? "Sandbox · " : ""}
                    {names[m.channel]} ·{" "}
                    {new Date(m.received * 1000).toLocaleString()} · {m.status}
                  </small>
                  <h3>
                    {m.name || m.sender} · {m.subject}
                  </h3>
                  <p
                    style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                  >
                    {m.text}
                  </p>
                  {m.truncated && (
                    <p>
                      Incomplete message. Review the full text in the original
                      app.
                    </p>
                  )}
                  {m.attachments?.length ? (
                    <p>Attachments (names only) · {m.attachments.join(", ")}</p>
                  ) : null}
                  <p>
                    {m.verdict.reason} ·{" "}
                    {Math.round(m.verdict.confidence * 100)}% rule score
                  </p>
                  {!guest && (
                    <label>
                      Classification
                      <select
                        value={m.verdict.classification}
                        onChange={(e) =>
                          run("correct", {
                            id: m.id,
                            classification: e.target.value,
                          })
                        }
                      >
                        {labels.map((l) => (
                          <option key={l} value={l}>
                            {l.replaceAll("_", " ")}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {m.related ? (
                    <button onClick={() => onProject(m.related!)}>
                      Open linked project
                    </button>
                  ) : (
                    <label>
                      <input
                        type="checkbox"
                        disabled={
                          m.truncated ||
                          (!!chosen.length && chosen[0].thread !== m.thread)
                        }
                        checked={selected.includes(m.id)}
                        onChange={(e) =>
                          pick(
                            e.target.checked
                              ? [...selected, m.id]
                              : selected.filter((x) => x !== m.id),
                          )
                        }
                      />
                      Select message
                    </label>
                  )}
                  <button
                    onClick={() =>
                      confirm("Remove this message from your inbox?") &&
                      run("delete", { id: m.id })
                    }
                  >
                    Remove from inbox
                  </button>
                </article>
              ))}
              {guest && chosen.length > 0 && (
                <div className="panel">
                  <h2>Review selected text</h2>
                  <blockquote style={{ whiteSpace: "pre-wrap" }}>
                    {chosen.map((m) => m.text).join("\n\n")}
                  </blockquote>
                  <p>
                    Check the selection in your request before choosing Analyze
                    request. Nothing is sent to AI yet.
                  </p>
                  <button
                    className="primary"
                    onClick={() =>
                      guest(chosen.map((m) => m.text).join("\n\n"))
                    }
                  >
                    Use selected messages
                  </button>
                </div>
              )}
              {!guest && chosen.length > 0 && (
                <form
                  className="panel"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void run("import", {
                      selected: chosen.map((m) => m.id),
                      ...Object.fromEntries(new FormData(e.currentTarget)),
                    });
                  }}
                >
                  <h2>Review {chosen.length} selected messages</h2>
                  <blockquote>
                    {chosen.map((m) => m.text).join("\n\n")}
                  </blockquote>
                  <small>
                    Only this selection goes into the project. You can approve
                    AI analysis next.
                  </small>
                  <p>
                    Check the original sender and remove sensitive details
                    before any external processing.
                  </p>
                  <label>
                    Project name
                    <input
                      required
                      name="title"
                      defaultValue={
                        chosen[0].sandbox
                          ? ""
                          : chosen[0].subject?.slice(0, 100)
                      }
                      maxLength={100}
                    />
                  </label>
                  <label>
                    Client name
                    <input
                      required
                      name="client"
                      defaultValue={
                        chosen[0].name ||
                        chosen[0].text.match(/called ([^.!?]+)/i)?.[1]
                      }
                      maxLength={100}
                    />
                  </label>
                  {!chosen[0].sandbox && chosen[0].channel !== "gmail" && (
                    <label>
                      Client-provided email for verification
                      <input name="email" type="email" required />
                    </label>
                  )}
                  {chosen.length > 25 && (
                    <p role="alert">Select at most 25 messages.</p>
                  )}
                  <button
                    className="primary"
                    disabled={busy || chosen.length > 25}
                  >
                    Create project from selection
                  </button>
                  {projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          confirm(
                            "Confirm the same client and link this update to " +
                              p.title +
                              "?",
                          )
                        )
                          void run("link", {
                            selected: chosen.map((m) => m.id),
                            id: p.id,
                          });
                      }}
                    >
                      Link to {p.title}
                    </button>
                  ))}
                </form>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
