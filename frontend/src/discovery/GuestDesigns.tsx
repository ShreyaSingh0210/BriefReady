import { useState } from "react";
import { guestDesigns, type GuestPreview } from "../services/api";
import { useProject, updateDraft } from "../store/projectStore";
import CopyButton from "../components/brief/CopyButton";
import { Showcase } from "./Showcase";
import { DesignTools } from "./Panels";
import { describe } from "./service";

export default function GuestDesigns() {
  const { project, text, server } = useProject();
  const source = project?.sources[0]?.text ?? text;
  if (!server || !source.trim() || Array.from(source).length > server.limit)
    return null;
  return (
    <section className="hub guestStudio" aria-label="Guest designs">
      <div className="panel">
        <h2>Design directions</h2>
        <p>
          Website requests get templates. Other projects get visual themes.
          Previews use your original request and clear on refresh.
        </p>
        <DesignRequest
          key={source}
          source={source}
          live={server.mode === "live"}
        />
      </div>
    </section>
  );
}

function DesignRequest({ source, live }: { source: string; live: boolean }) {
  const { draft, preview, busy, reply } = useProject();
  const [industry, sector] = useState("");
  const [client, name] = useState("");
  const [data, set] = useState<GuestPreview>();
  const [choices, select] = useState<Record<string, string>>({});
  const [editing, edit] = useState("");
  const [pending, wait] = useState(false);
  const [error, warn] = useState("");
  const [ai, mark] = useState(false);
  async function load(consent: boolean) {
    if (
      pending ||
      (consent &&
        !window.confirm(
          "Send a filtered copy of this request and industry to the configured AI providers? Only proceed with permission. This replaces your preview and selections.",
        ))
    )
      return;
    wait(true);
    warn("");
    try {
      const next = await guestDesigns(source, industry, consent);
      set(next);
      mark(consent);
      select({});
      edit("");
    } catch (e) {
      warn(
        e instanceof Error ? e.message : "Could not load designs. Try again.",
      );
    } finally {
      wait(false);
    }
  }
  const selected =
    data?.concepts.filter((c) => Object.values(choices).includes(c.style)) ||
    [];
  const summary = describe({
    turns: [],
    feedback: "",
    choices,
    concepts: selected,
    designMode: data?.designMode,
  }).trim();
  const current = data?.concepts.find((c) => c.style === editing);
  const section = "## Design preferences\n" + summary;
  return (
    <>
      <div className="guestFields">
        <label>
          Industry (optional)
          <input
            maxLength={60}
            disabled={pending}
            placeholder="Infer from request"
            value={industry}
            onChange={(e) => {
              sector(e.target.value);
              set(undefined);
              select({});
              warn("");
              edit("");
            }}
          />
        </label>
        <label>
          Business name (optional)
          <input
            maxLength={100}
            placeholder="Your business"
            value={client}
            onChange={(e) => name(e.target.value)}
          />
        </label>
      </div>
      <div className="actions">
        {(!data || ai) && (
          <button
            className="primary"
            disabled={pending || !!busy}
            onClick={() => load(false)}
          >
            Preview designs
          </button>
        )}
        {live && (
          <button disabled={pending || !!busy} onClick={() => load(true)}>
            Suggest designs with AI
          </button>
        )}
      </div>
      {pending ? (
        <p role="status">Preparing design options…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : null}
      {!data && (
        <small>
          Preview sends your request and industry to BriefReady without calling
          an AI provider.
        </small>
      )}
      {data && (
        <>
          <small>
            {ai ? "AI suggestions" : "Local suggestions"} · {data.industry}
          </small>
          <Showcase
            form={{
              ...data,
              styles: data.concepts.map((c) => c.style),
              client: client.trim() || "Your business",
              intro: "",
              title: "",
              questions: [],
              days: 0,
              strict: false,
              designs: false,
              product: "",
            }}
            choices={choices}
            change={select}
            edit={(c) => edit(c.style)}
          />
          {current && (
            <>
              <DesignTools
                c={current}
                website={data.designMode === "website"}
                update={(patch) =>
                  set({
                    ...data,
                    concepts: data.concepts.map((c) =>
                      c === current ? { ...c, ...patch } : c,
                    ),
                  })
                }
              />
              <button onClick={() => edit("")}>Done editing</button>
            </>
          )}
          {selected.length > 0 && (
            <div className="actions">
              <CopyButton label="Copy design preferences" text={summary} />
              {draft && !preview && !reply && (
                <button
                  disabled={!!busy || draft.brief.includes(section)}
                  onClick={() =>
                    updateDraft({ brief: draft.brief + "\n\n" + section })
                  }
                >
                  {draft.brief.includes(section)
                    ? "Added to draft"
                    : "Add preferences to draft"}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </>
  );
}
