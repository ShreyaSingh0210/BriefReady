import { useState } from "react";
import type { Version } from "./Studio";
import type { Item, Concept } from "./service";
import CopyButton from "../components/brief/CopyButton";
const options = {
  palette: ["Sand", "Forest", "Ink", "Citrus", "Rose", "Ice"],
  font: ["Serif", "Sans", "Mono"],
  bodyFont: ["Serif", "Sans", "Mono"],
  layout: ["split", "grid", "poster"],
  spacing: ["Airy", "Compact"],
  motif: ["Auto", "Orbit", "Bloom", "Prism", "Wave"],
  nav: ["Inline", "Centered"],
  art: ["Auto", "Detail", "Silhouette"],
  corners: ["Soft", "Square"],
};
export function DesignTools({
  website,
  c,
  update,
  remove,
  refine,
}: {
  website: boolean;
  c: Concept;
  update: (patch: Partial<Concept>) => void;
  remove?: () => void;
  refine?: () => void;
}) {
  return (
    <div className="panel">
      <h2>Edit {c.style}</h2>
      <p>{c.rationale}</p>
      <div className="pair">
        <label>
          Business focus
          <input
            maxLength={60}
            value={c.business || ""}
            onChange={(e) => update({ business: e.target.value })}
          />
        </label>
        <label>
          {website ? "Headline" : "Theme title"}
          <input
            maxLength={68}
            value={c.headline}
            onChange={(e) => update({ headline: e.target.value })}
          />
        </label>
        <label>
          {website ? "Call to action" : "Mood"}
          <input
            maxLength={36}
            value={c.action}
            onChange={(e) => update({ action: e.target.value })}
          />
        </label>
        {(Object.keys(options) as (keyof typeof options)[])
          .filter((k) => website || !["nav", "art"].includes(k))
          .map((k) => (
            <label key={k}>
              {k === "bodyFont"
                ? "Body type"
                : k === "font"
                  ? "Heading type"
                  : k[0].toUpperCase() + k.slice(1)}
              <select
                value={c[k] || options[k][0]}
                onChange={(e) => update({ [k]: e.target.value })}
              >
                {options[k].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          ))}
      </div>
      <div className="actions">
        {(["background", "foreground", "accent"] as const).map((k) => (
          <label key={k}>
            {k}
            <input
              type="color"
              value={c[k] || (k === "background" ? "#ffffff" : "#111111")}
              onChange={(e) => update({ [k]: e.target.value })}
            />
          </label>
        ))}
        <button
          onClick={() => update({ accent: "", background: "", foreground: "" })}
        >
          Use palette colours
        </button>
      </div>
      {c.sections.map((x, i) => (
        <div className="actions" key={i}>
          <input
            aria-label={(website ? "Section " : "Visual keyword ") + (i + 1)}
            maxLength={40}
            value={x}
            onChange={(e) =>
              update({
                sections: c.sections.map((s, n) =>
                  n === i ? e.target.value : s,
                ),
              })
            }
          />
          <button
            disabled={!i}
            onClick={() => {
              const s = [...c.sections];
              s.splice(i, 1);
              s.splice(i - 1, 0, x);
              update({ sections: s });
            }}
          >
            Move up
          </button>
          <button
            disabled={c.sections.length <= 2}
            onClick={() =>
              update({ sections: c.sections.filter((_, n) => n !== i) })
            }
          >
            Hide
          </button>
        </div>
      ))}
      {c.sections.length < 4 && (
        <button
          onClick={() =>
            update({
              sections: [
                ...c.sections,
                website ? "New section" : "New keyword",
              ],
            })
          }
        >
          {website ? "Add section" : "Add keyword"}
        </button>
      )}
      <div className="actions">
        {refine && <button onClick={refine}>Regenerate {c.style}</button>}
        {remove && <button onClick={remove}>Exclude from form</button>}
      </div>
    </div>
  );
}
export function Trail({
  v,
  item,
  jump,
}: {
  v: Version;
  item: Item;
  jump: (key: string) => void;
}) {
  const [q, find] = useState(""),
    [type, filter] = useState("All");
  const events = [
    ...v.events.map((e) => ({ ...e, type: "Activity" })),
    ...v.messages.map((m) => ({
      time: m.time,
      event: m.sender + " · " + m.text,
      type: "Message",
    })),
    ...item.conversations.map((m) => ({
      time: m.created,
      type: "Submission",
      event: m.body
        ? m.body.turns.map((t) => t.question + " · " + t.answer).join("\n")
        : "Temporary reply",
    })),
  ].sort((a, b) => b.time - a.time);
  return (
    <div className="panel">
      <h2>Project history</h2>
      <div className="pair">
        <input
          type="search"
          aria-label="Search history"
          placeholder="Search history"
          value={q}
          onChange={(e) => find(e.target.value)}
        />
        <select
          aria-label="Activity type"
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          {["All", "Activity", "Message", "Submission"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      {events
        .filter(
          (e) =>
            (type === "All" || type === e.type) &&
            e.event.toLowerCase().includes(q.toLowerCase()),
        )
        .map((e, i) => (
          <div key={i} className="event">
            <small>
              {e.type} · {new Date(e.time * 1000).toLocaleString()}
            </small>
            <pre>{e.event}</pre>
            {e.type === "Submission" && (
              <button onClick={() => jump("chat")}>View full response</button>
            )}
          </div>
        ))}
      <h3>Saved versions</h3>
      {v.history.map((h) => (
        <details key={h.version}>
          <summary>
            {h.state} · {h.version.slice(0, 8)} ·{" "}
            {new Date(h.time * 1000).toLocaleString()}
          </summary>
          <div className="pair">
            <div>
              <h3>Saved</h3>
              <pre>{h.brief}</pre>
            </div>
            <div>
              <h3>Current</h3>
              <pre>{v.content.brief}</pre>
            </div>
          </div>
          <CopyButton label="Copy this version" text={h.brief} />
        </details>
      ))}
    </div>
  );
}
