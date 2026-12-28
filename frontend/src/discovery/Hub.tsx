import { ChatUpload, joinChat } from "./ChatUpload";
import MessageImport from "./MessageImport";
import { Clients, Rail, Download } from "./Library";
import { Menu, X, Bell, Inbox as Tray, Pencil, Settings } from "lucide-react";
import { health } from "../services/api";
import { useEffect, useState } from "react";
import { Workspace } from "../workspace";
import { useProject } from "../store/projectStore";
import Navbar from "../components/layout/Navbar";
import HomePage from "../pages/HomePage";
import CopyButton from "../components/brief/CopyButton";
import { Overview, status } from "./Overview";
import { Concepts } from "./Portal";
import Studio from "./Studio";
import { Channels } from "./Channels";
import {
  api,
  load,
  describe,
  type Account,
  type Form,
  type Item,
  type Conversation,
} from "./service";

const date = (value: number) => new Date(value * 1000).toLocaleString();
export default function Hub({ initial }: { initial: Account }) {
  const [me, set] = useState(initial),
    [page, go] = useState(initial.workspace ? "Overview" : "Settings"),
    [id, pick] = useState(""),
    [note, say] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [section, selectSection] = useState("");
  const [business, edit] = useState(""),
    [design, style] = useState(""),
    [temp, collect] = useState<Conversation>(),
    [privateReply, restrict] = useState(false);
  const [version, revision] = useState(0);
  const [collapsed, shrink] = useState(false),
    [drawer, showDrawer] = useState(false),
    [alerts, showAlerts] = useState(false),
    [dirty, mark] = useState(false),
    [expired, end] = useState(false);
  const [mailText, setMailText] = useState("");
  const [inboxFilter, filterInbox] = useState("");
  const [importing, showImport] = useState(false);
  const [mode, theme] = useState(() => {
    try {
      return localStorage.getItem("briefready.theme") || "night";
    } catch {
      return "night";
    }
  });
  useEffect(() => {
    function readMode() {
      try {
        theme(localStorage.getItem("briefready.theme") || "night");
      } catch {
        return;
      }
    }
    window.addEventListener("appearance", readMode);
    return () => window.removeEventListener("appearance", readMode);
  }, []);
  useEffect(() => {
    function expire() {
      end(true);
    }
    function esc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        showDrawer(false);
        showAlerts(false);
      }
    }
    window.addEventListener("keydown", esc);
    window.addEventListener("briefready-expired", expire);
    return () => {
      window.removeEventListener("keydown", esc);
      window.removeEventListener("briefready-expired", expire);
    };
  }, []);
  const [narrow, setNarrow] = useState(
    window.matchMedia?.("(max-width:1050px)")?.matches ?? false,
  );
  useEffect(() => {
    const media = window.matchMedia?.("(max-width:1050px)");
    if (!media) return;
    function change() {
      setNarrow(media.matches);
      showDrawer(false);
    }
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const current = me.projects.find((p) => p.id === id);
  const state = useProject();
  function navigate(next: string) {
    if (
      page === "Project" &&
      next !== "Project" &&
      dirty &&
      !confirm("Discard unsaved form changes?")
    )
      return;
    if (next !== "New") setMailText("");
    if (next !== "Project") mark(false);
    showDrawer(false);
    showAlerts(false);
    filterInbox("");
    showImport(false);
    go(next);
    warn("");
    say("");
    window.scrollTo(0, 0);
  }
  function open(p: Item) {
    if (useProject.getState().busy) {
      warn("Finish the current action before switching projects.");
      return;
    }
    if (p.id !== id || p.version !== version) {
      if (id && !confirm("Switch projects and discard unsaved work?")) return;
      useProject.setState(
        {
          ...useProject.getInitialState(),
          text: p.snapshot?.text ?? p.text,
          project: p.snapshot?.project,
          draft: p.snapshot?.draft,
        },
        true,
      );
      revision(p.version);
      if (p.snapshot?.project)
        void health()
          .then((server) => useProject.setState({ server }))
          .catch(() => warn("Could not connect to analysis service."));
      pick(p.id);
      edit(p.snapshot?.business || "");
      style(p.snapshot?.design || "");
      collect(undefined);
      restrict(false);
    }
    selectSection(
      p.stage === "Submitted" ? "chat" : p.formVersion ? "invite" : "",
    );
    navigate("Project");
  }
  async function run(action: string, values: Record<string, unknown> = {}) {
    if (busy) return;
    wait(true);
    warn("");
    say("");
    try {
      if (action === "load") {
        set(await load());
        say("Updated");
        return;
      }
      const result = await api<
        { token: string; id: string } & Conversation & Form
      >("workspace", { action, id, ...values });
      if (["logout", "deleteAccount"].includes(action)) {
        sessionStorage.removeItem("briefready.workspace");
        localStorage.removeItem("briefready.workspace");
        location.reload();
        return;
      }
      if (action === "collect") {
        collect(result);
        restrict(true);
      }
      if (["clear", "remove", "delete", "forgetDesigns"].includes(action)) {
        pick("");
        collect(undefined);
        useProject.setState(useProject.getInitialState(), true);
        navigate("Clients");
      }
      const fresh = await load();
      set(fresh);
      if (action === "create")
        open(fresh.projects.find((p) => p.id === result.id)!);
      if (action === "finalize") say("Final brief approved and saved");
      if (action === "save" || action === "finalize") revision(version + 1);
      if (action === "profile") navigate("Overview");
      if (["save", "profile", "revoke"].includes(action))
        say("Saved on server");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function leave() {
    if (confirm("Log out and discard unsaved work?")) void run("logout");
  }
  function save(final = false) {
    const { project, draft } = useProject.getState();
    if (
      privateReply ||
      (!me.days && project?.sources.some((s) => s.type === "reply"))
    ) {
      warn(
        "Temporary replies cannot be saved in a project. Copy the reviewed outputs instead.",
      );
      return;
    }
    if (!me.briefs) {
      warn("Enable brief storage in Settings to save your progress.");
      return;
    }
    void run(final ? "finalize" : "save", {
      reviewed: current?.conversations.filter((c) => c.body).map((c) => c.id),
      version,
      snapshot: {
        text: state.text,
        business,
        design: me.designs ? design : "",
        project,
        draft,
      },
    });
  }
  function chat(c: Conversation) {
    return (
      <section className="panel thread">
        <h3>
          Questionnaire submission {c.version && "· " + c.version.slice(0, 8)}
        </h3>
        {current && (
          <>
            <details>
              <summary>Compare with the original request</summary>
              <div className="pair">
                <blockquote>{current.text}</blockquote>
                <div>
                  {c.turns.map((t) => (
                    <p key={t.id}>
                      <b>
                        {/^(skip|not sure|unknown)$/i.test(t.answer)
                          ? "Unresolved"
                          : /\b(instead|change|replace|also add)\b/i.test(
                                t.answer,
                              )
                            ? "Possible scope change"
                            : "Client answer"}
                      </b>{" "}
                      · {t.question} — {t.answer}
                    </p>
                  ))}
                </div>
              </div>
            </details>
            {!!c.concepts?.length && (
              <Concepts
                form={{
                  title: current.title,
                  client: current.client,
                  industry: current.industry,
                  product: "",
                  strict: false,
                  days: me.days,
                  designs: me.designs,
                  intro: "",
                  questions: [],
                  designMode: c.designMode,
                  concepts: c.concepts,
                  styles: c.concepts.map((x) => x.style),
                }}
                choices={c.choices}
              />
            )}
          </>
        )}
        {c.turns.map((t) => (
          <div key={t.id}>
            <small>Question · {t.question}</small>
            <p>Client · {t.answer}</p>
          </div>
        ))}
        <p>
          {Object.entries(c.choices)
            .map(([k, v]) => k + " · " + v)
            .join(", ")}{" "}
          {c.feedback}
        </p>
        <div className="actions">
          <CopyButton label="Copy answers" text={describe(c)} />
          <Download name="answers" content={describe(c)} />
          <button
            onClick={() => {
              edit([business, describe(c)].filter(Boolean).join("\n\n"));
              selectSection("notes");
            }}
          >
            Add answers to business draft
          </button>
          {state.draft && (
            <button
              onClick={() => {
                if (!state.draft) {
                  warn("Generate a brief from the original request first.");
                  return;
                }
                if (state.reply || state.preview) {
                  warn("Finish the pending review first.");
                  return;
                }
                if (state.replyText && !confirm("Replace the unsent reply?"))
                  return;
                useProject.setState({
                  showBrief: true,
                  replyText: describe(c),
                });
                selectSection("");
                document.querySelector(".hub")?.scrollIntoView();
                say(
                  "Review the pasted answers below before matching them to your questions.",
                );
              }}
            >
              Review in brief
            </button>
          )}
          <button
            onClick={() => {
              selectSection("notes");
              style(
                design +
                  "\nClient choices\n" +
                  Object.entries(c.choices)
                    .map(([k, v]) => k + " · " + v)
                    .join("\n") +
                  "\n" +
                  c.feedback,
              );
            }}
          >
            Add choices to design draft
          </button>
        </div>
      </section>
    );
  }
  return (
    <Workspace.Provider
      value={{ name: me.workspace || "Workspace setup", leave }}
    >
      <div className="product">
        <Navbar />
        {expired && (
          <div role="alert" className="panel">
            Your session expired. Copy any unsaved work before signing in again.
            <button onClick={() => location.reload()}>Sign in again</button>
          </div>
        )}
        {me.workspace && (
          <div className="toolbar">
            <button
              className="hamburger"
              aria-expanded={drawer}
              onClick={() => showDrawer(!drawer)}
            >
              {drawer ? <X /> : <Menu />} Menu
            </button>
            <button onClick={() => navigate("Overview")}>Workspace</button>
            {page === "Project" || page === "New" ? (
              <>
                <button onClick={() => navigate("Clients")}>Clients</button>
                <small>
                  / {page === "New" ? "New project" : current?.title}
                </small>
              </>
            ) : (
              <small>/ {page}</small>
            )}
            <button disabled={busy} onClick={() => run("load")}>
              Refresh
            </button>
            <button
              aria-label="Notifications"
              aria-expanded={alerts}
              onClick={() => showAlerts(!alerts)}
            >
              <Bell />
            </button>
            <button
              onClick={() => navigate("Settings")}
              aria-label="Profile and settings"
            >
              <Settings />
              {me.name}
            </button>
            {alerts && (
              <div className="notices">
                <strong>Project updates</strong>
                {!me.projects.length && <p>No project activity yet.</p>}
                {me.projects.slice(0, 6).map((p) => (
                  <button key={p.id} onClick={() => open(p)}>
                    {p.title} · {status(p)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div
          className={
            me.workspace
              ? "desk" +
                (drawer ? " drawer" : "") +
                (collapsed ? " collapsed" : "")
              : "setupDesk"
          }
        >
          {me.workspace && (!narrow || drawer) && (
            <Rail
              collapse={() => {
                if (!narrow) shrink(!collapsed);
                showDrawer(false);
              }}
              me={me}
              page={page === "Project" || page === "New" ? "Clients" : page}
              navigate={navigate}
              busy={busy}
            />
          )}
          <main className="hub">
            {busy && <p role="status">Working…</p>}
            {note && <p role="status">{note}</p>}
            {error && <p role="alert">{error}</p>}
            {page === "Overview" ? (
              <Overview me={me} navigate={navigate} open={open} />
            ) : page === "Settings" ? (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = new FormData(e.currentTarget);
                  void run("profile", {
                    name: v.get("name"),
                    title: v.get("title"),
                    days: Number(v.get("days")),
                    briefs: v.has("briefs"),
                    designs: v.has("designs"),
                  });
                }}
              >
                <h2>{me.workspace ? "Settings" : "Create your workspace"}</h2>
                <p>{me.email}</p>
                {me.workspace && (
                  <>
                    <label>
                      Appearance
                      <select
                        value={mode}
                        onChange={(e) => {
                          theme(e.target.value);
                          localStorage.setItem(
                            "briefready.theme",
                            e.target.value,
                          );
                          window.dispatchEvent(new Event("appearance"));
                        }}
                      >
                        <option value="day">Light</option>
                        <option value="night">Dark</option>
                        <option value="system">System</option>
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => navigate("Integrations")}
                    >
                      Manage connections and sync
                    </button>
                  </>
                )}
                <label>
                  Full name
                  <input
                    required
                    name="name"
                    maxLength={100}
                    defaultValue={me.name}
                  />
                </label>
                <label>
                  Workspace name
                  <input
                    required
                    name="title"
                    maxLength={100}
                    defaultValue={me.workspace}
                  />
                </label>
                <label>
                  Save conversation history
                  <select name="days" defaultValue={me.days}>
                    <option value={0}>Off · temporary delivery</option>
                    {[7, 30, 90].map((n) => (
                      <option value={n} key={n}>
                        {n} days
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  When off, replies expire after first collection or 24 hours.
                  Use manual delivery when inviting to avoid uploading answers.
                  Changing retention removes saved forms. Earlier saved chats
                  retain their original expiry. Changing chat or design
                  retention revokes existing invitations.
                </p>
                <label>
                  <input
                    name="briefs"
                    type="checkbox"
                    defaultChecked={me.briefs}
                  />
                  Allow saving reviewed projects and briefs
                </label>
                <label>
                  <input
                    name="designs"
                    type="checkbox"
                    defaultChecked={me.designs}
                  />
                  Save selected design attributes separately for 30 days
                </label>
                <button disabled={busy} className="primary">
                  {me.workspace ? "Save settings" : "Create Workspace"}
                </button>
                {me.workspace && (
                  <div className="actions">
                    <button
                      type="button"
                      onClick={() =>
                        confirm(
                          "Permanently delete all conversations, forms, invitations and saved review snapshots? Original project requests and independent preferences remain.",
                        ) && run("clear")
                      }
                    >
                      Delete all conversations
                    </button>
                    <details>
                      <summary>Delete account</summary>
                      <label>
                        Confirm with your password
                        <input
                          type="password"
                          name="deletion"
                          autoComplete="current-password"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={(e) => {
                          const password = String(
                            new FormData(e.currentTarget.form!).get(
                              "deletion",
                            ) || "",
                          );
                          if (!password)
                            return warn("Enter your password first.");
                          if (
                            confirm(
                              "Permanently delete this account, all projects and invitations?",
                            )
                          )
                            void run("deleteAccount", { password });
                        }}
                      >
                        Delete account permanently
                      </button>
                    </details>
                  </div>
                )}
              </form>
            ) : page === "Integrations" ? (
              <>
                <Channels
                  key={inboxFilter}
                  manage={!inboxFilter}
                  initialFilter={inboxFilter || "All"}
                  onMail={(text) => {
                    setMailText(text);
                    navigate("New");
                  }}
                  historyDays={me.days}
                  navigate={(target) => {
                    if (target === "Import") {
                      showImport(true);
                      requestAnimationFrame(() =>
                        document
                          .getElementById("import-request")
                          ?.scrollIntoView(),
                      );
                    } else navigate(target);
                  }}
                  openInbox={(channel) => {
                    navigate("Integrations");
                    filterInbox(channel);
                  }}
                  projects={me.projects}
                  onProject={async (pid, message) => {
                    const fresh = await load();
                    const p = fresh.projects.find((x) => x.id === pid);
                    if (!p) throw Error("Project unavailable");
                    set(fresh);
                    open(p);
                    if (message) {
                      edit(
                        [p.snapshot?.business || p.text, message].join("\n\n"),
                      );
                      selectSection("notes");
                      say(
                        "Review the update and save the project to keep your changes.",
                      );
                    } else
                      selectSection(
                        pid.startsWith("in_") ? "source" : "invite",
                      );
                  }}
                />
                {importing && (
                  <div id="import-request">
                    <button onClick={() => showImport(false)}>
                      Close import
                    </button>
                    <MessageImport
                      projects={me.projects}
                      open={open}
                      busy={busy || !!state.busy}
                      create={(values) => void run("create", values)}
                      update={(p, message) => {
                        if (state.busy || state.reply || state.preview)
                          return warn("Finish the current review first.");
                        if (
                          id &&
                          id !== p.id &&
                          !confirm("Switch projects and discard unsaved edits?")
                        )
                          return;
                        const target = p.id === id ? state : p.snapshot;
                        if (target?.project && !target.draft)
                          return warn(
                            "Open the project and generate a draft before reviewing an update.",
                          );
                        if (
                          target?.draft &&
                          p.id === id &&
                          state.replyText &&
                          !confirm("Replace the unsent reply?")
                        )
                          return;
                        open(p);
                        if (target?.draft)
                          useProject.setState({
                            showBrief: true,
                            replyText: message,
                          });
                        else
                          useProject.setState({
                            text: (target?.text || p.text) + "\n\n" + message,
                          });
                        say(
                          "Review the update before saving. Your saved project is unchanged.",
                        );
                      }}
                    />
                  </div>
                )}
              </>
            ) : page === "New" ? (
              <form
                className="panel"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run(
                    "create",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  );
                }}
              >
                <h2>New project</h2>
                <div className="actions">
                  <button
                    type="button"
                    onClick={() => navigate("Integrations")}
                  >
                    <Tray />
                    Import from account
                  </button>
                </div>
                <h3>Enter a request manually</h3>
                <p>
                  Start with a client message. You can review the questions and
                  design examples before sharing anything.
                </p>
                <label>
                  Project name
                  <input required name="title" maxLength={100} />
                </label>
                <label>
                  Client or business name
                  <input required name="client" maxLength={100} />
                </label>
                <label>
                  Client email
                  <input required name="email" type="email" />
                </label>
                <label>
                  Industry
                  <input
                    name="industry"
                    list="industry-suggestions"
                    maxLength={60}
                    placeholder="Any industry, or leave blank to infer"
                  />
                  <datalist id="industry-suggestions">
                    {me.industries.map((i) => (
                      <option key={i} value={i} />
                    ))}
                  </datalist>
                </label>
                <label>
                  Original request
                  <textarea
                    id="new-project-request"
                    defaultValue={mailText}
                    placeholder="Paste your client’s original message…"
                    required
                    name="text"
                    maxLength={5000}
                  />
                </label>
                <ChatUpload
                  append={(addition) => {
                    const field = document.querySelector<HTMLTextAreaElement>(
                      "#new-project-request",
                    );
                    if (field) field.value = joinChat(field.value, addition);
                  }}
                />
                <p>
                  Saves this request and contact information until project
                  deletion. Remove sensitive details first.
                </p>
                <button disabled={busy} className="primary">
                  Save and open project
                </button>
              </form>
            ) : page === "Project" && current ? (
              <>
                <div className="row">
                  <div>
                    <small className="kicker">
                      {current.channel}{" "}
                      {current.id.startsWith("sim_") ? "· Sandbox" : ""} ·{" "}
                      {current.industry}
                    </small>
                    <h1>{current.title}</h1>
                  </div>
                  <small>
                    {current.client} · {status(current)}
                  </small>
                </div>
                <div className="actions">
                  <button
                    className="primary"
                    onClick={() => save()}
                    disabled={busy || !!state.busy}
                  >
                    Save project
                  </button>
                  <button
                    onClick={() =>
                      confirm(
                        "Delete this project, all its invitations and responses permanently?",
                      ) && run("delete")
                    }
                  >
                    Delete project
                  </button>
                </div>
                <div className="projectTabs" aria-label="Project sections">
                  {[
                    ["", "Overview"],
                    ["source", "Request"],
                    ["notes", "Brief"],
                    ["invite", "Client questionnaire"],
                    ["designs", "Design concepts"],
                    ["chat", "Replies (" + current.conversations.length + ")"],
                    ["history", "History"],
                  ].map(([k, name]) => (
                    <button
                      key={k}
                      aria-pressed={section === k}
                      onClick={() => selectSection(k)}
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <Studio
                  key={current.id}
                  tab={section}
                  jump={selectSection}
                  changed={mark}
                  onSync={async () => set(await load())}
                  item={current}
                  days={me.days}
                  designs={me.designs}
                  onReview={(text) => {
                    edit(text);
                    selectSection("notes");
                  }}
                />
                <div hidden={section !== "chat"}>
                  <h2>Client responses</h2>
                  {!temp && !current.conversations.length && (
                    <p>
                      No replies yet. Share a questionnaire with{" "}
                      {current.client}, then refresh after submission.
                    </p>
                  )}
                  {temp && chat(temp)}
                  {current.conversations.map((m) => (
                    <div key={m.id}>
                      <small>
                        {date(m.created)} · expires {date(m.expires)}
                      </small>
                      {m.body ? (
                        chat(m.body)
                      ) : (
                        <button
                          onClick={() =>
                            confirm(
                              "Collect this message once? The server copy will be deleted.",
                            ) && run("collect", { text: m.id })
                          }
                        >
                          Collect temporary reply
                        </button>
                      )}
                      <button
                        onClick={() =>
                          confirm(
                            "Delete this conversation and the saved review snapshot containing evidence?",
                          ) && run("remove", { text: m.id })
                        }
                      >
                        Delete conversation
                      </button>
                    </div>
                  ))}
                </div>
                <div hidden={section !== "notes"} className="panel">
                  <h2>
                    <Pencil /> Business and design briefs
                  </h2>
                  <label>
                    Business brief
                    <textarea
                      aria-label="Business brief"
                      value={business}
                      onChange={(e) => edit(e.target.value)}
                    />
                  </label>
                  <div className="actions">
                    {current.snapshot?.approvedAt &&
                      current.snapshot.business === business && (
                        <p>
                          Previously approved{" "}
                          {date(current.snapshot.approvedAt)}
                        </p>
                      )}
                    {current.conversations.some((c) => c.body) && (
                      <button
                        disabled={!business.trim() || busy || privateReply}
                        onClick={() =>
                          confirm(
                            "Approve this reviewed brief and save it as the current project snapshot?",
                          ) && save(true)
                        }
                      >
                        Approve final brief
                      </button>
                    )}
                    <CopyButton label="Copy business brief" text={business} />
                    <Download name="business brief" content={business} />
                  </div>
                  <label>
                    Design preference brief
                    <textarea
                      value={design}
                      onChange={(e) => style(e.target.value)}
                    />
                  </label>
                  <div className="actions">
                    <CopyButton label="Copy design brief" text={design} />
                    <Download name="design brief" content={design} />
                  </div>
                  <p>
                    Design storage must be enabled to include design text in a
                    saved brief.
                  </p>
                  {current.preferences.map((v, i) => (
                    <p key={i}>
                      {Object.entries(v)
                        .map(([k, s]) => k + " · " + s)
                        .join(", ")}
                    </p>
                  ))}
                  {!!current.preferences.length && (
                    <button
                      onClick={() =>
                        confirm("Delete the separate saved design choices?") &&
                        run("forgetDesigns")
                      }
                    >
                      Delete saved choices
                    </button>
                  )}
                </div>
                {!/^(sim_|in_)/.test(current.id) && (
                  <div hidden={section !== ""}>
                    <HomePage embedded />
                  </div>
                )}
              </>
            ) : (
              <Clients me={me} navigate={navigate} open={open} />
            )}
          </main>
        </div>
      </div>
    </Workspace.Provider>
  );
}
