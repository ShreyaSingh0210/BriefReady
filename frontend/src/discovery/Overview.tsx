import { useState, useEffect } from "react";
import {
  ArrowUpRight,
  Plus,
  FileText,
  Inbox,
  Plug,
  Clock3,
  Layers,
  MessagesSquare,
  ChevronRight,
  Search,
  ArrowRight,
  TriangleAlert,
} from "lucide-react";
import { api, type Account, type Item } from "./service";
import BriefIllustration from "../components/layout/BriefIllustration";
export function status(p: Item) {
  if (
    p.snapshot?.approvedAt &&
    p.snapshot.approvedAt >= (p.conversations[0]?.created || 0) &&
    p.stage === "Submitted"
  )
    return "Final brief";
  if (p.stage === "Draft")
    return p.formVersion ? "Review draft" : "Prepare draft";
  return p.stage;
}
export function Overview({
  me,
  navigate,
  open,
}: {
  me: Account;
  navigate: (s: string) => void;
  open: (p: Item) => void;
}) {
  const [q, search] = useState(""),
    [filter, choose] = useState("");
  const [accounts, set] = useState<{
      connections: { channel: string; state: string }[];
      needsReview: boolean;
    }>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const c = new AbortController();
    api<NonNullable<typeof accounts>>(
      "channels",
      { action: "summary" },
      c.signal,
    )
      .then(set)
      .catch(() => {
        if (!c.signal.aborted) fail(true);
      });
    return () => c.abort();
  }, [me]);
  const projects = me.projects;
  const awaiting = (p: Item) => ["Issued", "Verified"].includes(p.state);
  const reviews = projects.filter((p) =>
    [
      "Review draft",
      "Awaiting sending approval",
      "Submitted",
      "Delivery unknown",
      "Expired",
    ].includes(status(p)),
  );
  const counters = [
    ["Projects", Layers, projects],
    ["Drafts", FileText, projects.filter((p) => p.stage === "Draft")],
    ["Awaiting reply", Clock3, projects.filter(awaiting)],
    [
      "Responses",
      MessagesSquare,
      projects.filter((p) => p.conversations.length),
    ],
  ] as const;
  const shown = (counters.find((x) => x[0] === filter)?.[2] || projects).filter(
    (p) =>
      [p.client, p.title, p.channel, p.industry, p.stage]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  return (
    <>
      <div className="row">
        <div>
          <small className="kicker">Workspace overview</small>
          <h1>Welcome back, {me.name.split(" ")[0]}</h1>
        </div>
        <button className="primary" onClick={() => navigate("New")}>
          <Plus />
          New project
        </button>
      </div>
      <div className="quick">
        {(
          [
            ["Conversation Inbox", Inbox],
            ["Paste client request", FileText],
            ["Connect account", Plug],
          ] as const
        ).map(([name, Icon], i) => (
          <button
            key={name}
            onClick={() =>
              navigate(
                ["Conversation Inbox", "Message review", "Integrations"][i],
              )
            }
          >
            <Icon />
            {name}
            <ArrowUpRight />
          </button>
        ))}
      </div>
      <div className="counts">
        {counters.map(([name, Icon, items]) => (
          <button
            key={name}
            aria-pressed={filter === name}
            onClick={() => choose(name === filter ? "" : name)}
          >
            <span>
              <Icon />
              {name}
            </span>
            <b>{items.length}</b>
          </button>
        ))}
      </div>
      <div className="overviewGrid">
        <div>
          <div className="row">
            <h2>{filter || "Recent projects"}</h2>
            {!!projects.length && (
              <button onClick={() => navigate("My Projects")}>
                View all <ChevronRight />
              </button>
            )}
          </div>
          {!!projects.length && (
            <label className="find">
              <Search />
              <input
                type="search"
                placeholder="Search projects and clients"
                aria-label="Search projects and clients"
                value={q}
                onChange={(e) => search(e.target.value)}
              />
            </label>
          )}
          {!projects.length ? (
            <div className="panel welcome">
              <div>
                <h2>Start with a client conversation</h2>
                <p>
                  Bring in a request, shape the brief and review a personalized
                  form before you share it.
                </p>
                <button onClick={() => navigate("New")}>
                  Start a project <ArrowRight />
                </button>
              </div>
              <BriefIllustration />
            </div>
          ) : !shown.length ? (
            <p>No projects match this view.</p>
          ) : (
            shown.slice(0, 8).map((p) => (
              <button
                className="projectTile"
                key={p.id}
                onClick={() => open(p)}
              >
                <b className="avatar">{p.title[0]}</b>
                <div>
                  <strong>{p.title}</strong>
                  <small>
                    {p.client} · {p.industry} · {p.channel}
                    {p.id.startsWith("sim_") ? " simulation" : ""}
                  </small>
                  <small>{new Date(p.updated * 1000).toLocaleString()}</small>
                </div>
                <span>{status(p)}</span>
                <ChevronRight />
              </button>
            ))
          )}
        </div>
        <div>
          <h2>Needs attention</h2>
          <div className="panel attention">
            {reviews.length === 0 && <p>No project actions pending.</p>}
            {reviews.map((p) => (
              <button key={p.id} onClick={() => open(p)}>
                <div>
                  <small>{status(p)}</small>
                  {p.title}
                </div>
                <ArrowRight />
              </button>
            ))}
            {accounts?.needsReview && (
              <button onClick={() => navigate("Conversation Inbox")}>
                <Inbox />
                Review incoming requests
              </button>
            )}
          </div>
          <h2>Communication plugins</h2>
          <div className="panel attention">
            {failed ? (
              <p role="alert">Could not load accounts. Use Refresh to retry.</p>
            ) : !accounts ? (
              <p role="status">Checking connections…</p>
            ) : (
              accounts.connections.map((a) => (
                <button
                  key={a.channel}
                  onClick={() => navigate("Integrations")}
                >
                  {["Authorization required", "Error"].includes(a.state) && (
                    <TriangleAlert />
                  )}
                  {a.channel === "gmail"
                    ? "Email · Gmail"
                    : a.channel === "instagram"
                      ? "Instagram"
                      : a.channel === "webhook"
                        ? "Incoming webhook"
                        : "WhatsApp"}
                  <small>{a.state}</small>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
      <div className="pluginDock">
        <button className="primary" onClick={() => navigate("Integrations")}>
          <Plus aria-hidden="true" /> Add plugin
        </button>
        <button onClick={() => navigate("Message review")}>
          Paste or upload chat
        </button>
      </div>
    </>
  );
}
