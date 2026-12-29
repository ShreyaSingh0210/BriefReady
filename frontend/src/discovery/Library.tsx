import { useState } from "react";
import {
  PanelLeft,
  ArrowUpRight,
  Search,
  Users,
  Settings,
  LayoutGrid,
  Plus,
} from "lucide-react";
import type { Account, Item } from "./service";
const sections = [
  ["Overview", LayoutGrid],
  ["New Project", Plus],
  ["Clients", Users],
  ["Settings", Settings],
] as const;

export function Rail({
  me,
  page,
  navigate,
  busy,
  collapse,
}: {
  collapse: () => void;
  me: Account;
  page: string;
  navigate: (s: string) => void;
  busy: boolean;
}) {
  return (
    <aside className="rail" aria-label="Workspace">
      <button aria-label="Collapse navigation" onClick={collapse}>
        <PanelLeft /> <span>Navigation</span>
      </button>
      <div className="member">
        <b>{me.name.slice(0, 1).toUpperCase()}</b>
        <div>
          {me.name}
          <small>Freelancer</small>
        </div>
      </div>
      {sections.map(([label, Icon]) => (
        <button
          title={label}
          aria-label={label}
          key={label}
          aria-pressed={page === label}
          onClick={() => navigate(label === "New Project" ? "New" : label)}
          disabled={busy}
        >
          <Icon size={18} />
          <span>{label}</span>
        </button>
      ))}
    </aside>
  );
}
export function Clients({
  me,
  open,
  navigate,
}: {
  me: Account;
  open: (p: Item) => void;
  navigate: (s: string) => void;
}) {
  const [query, search] = useState("");
  const visible = me.projects.filter((p) =>
    [p.title, p.client, p.email, p.industry]
      .join(" ")
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <div className="row">
        <div>
          <h1>Clients</h1>
          <p>Open a project to manage its questionnaire, replies and brief.</p>
        </div>
        <button className="primary" onClick={() => navigate("New")}>
          <Plus />
          New project
        </button>
      </div>
      {!!me.projects.length && (
        <label className="find">
          <Search />
          <input
            aria-label="Search clients"
            placeholder="Search clients or projects"
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      )}
      {!visible.length && (
        <p>
          {me.projects.length
            ? "No matching clients."
            : "Create a project to add your first client."}
        </p>
      )}
      {visible.map((p) => (
        <section className="panel projectRow" key={p.id}>
          <div className="row">
            <div>
              <h3>{p.client}</h3>
              <p>
                {p.title} · {p.stage}
              </p>
              <small>
                {p.email} · {p.conversations.length}{" "}
                {p.conversations.length === 1 ? "reply" : "replies"}
              </small>
            </div>
            <button onClick={() => open(p)}>
              Open project <ArrowUpRight size={17} />
            </button>
          </div>
        </section>
      ))}
    </>
  );
}
export function Download({ name, content }: { name: string; content: string }) {
  return (
    <button
      disabled={!content.trim()}
      onClick={() => {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([content], { type: "text/plain;charset=utf-8" }),
        );
        link.download = name + ".txt";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 2000);
      }}
    >
      Download {name}
    </button>
  );
}
