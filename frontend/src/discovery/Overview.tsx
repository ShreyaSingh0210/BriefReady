import { useState } from "react";
import { Plus, ChevronRight, Search } from "lucide-react";
import type { Account, Item } from "./service";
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
  const [q, search] = useState("");
  const projects = me.projects;
  const shown = projects.filter((p) =>
    [p.client, p.title, p.industry, p.stage]
      .join(" ")
      .toLowerCase()
      .includes(q.trim().toLowerCase()),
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
      <section>
        {" "}
        <div className="row">
          <h2>Recent work</h2>
          {!!projects.length && (
            <button onClick={() => navigate("Clients")}>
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
            </div>
            <BriefIllustration />
          </div>
        ) : !shown.length ? (
          <p>No projects match this view.</p>
        ) : (
          shown.slice(0, 8).map((p) => (
            <button className="projectTile" key={p.id} onClick={() => open(p)}>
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
      </section>
      <div className="pluginDock">
        <button onClick={() => navigate("Integrations")}>
          <Plus />
          Add plugin
        </button>
      </div>
    </>
  );
}
