import {
  authorizeDelivery,
  loadDeliveryGoogle,
  gmailAvailable,
} from "./GmailPicker";
import { address, gmail, sendMail } from "./gmailAutomation";
import { useEffect, useState } from "react";
import { api, describe, type Concept, type Item, type Form } from "./service";
import { Fields } from "./Fields";
import Portal from "./Portal";
import { Trail, DesignTools } from "./Panels";
import { Concepts } from "./Portal";
import CopyButton from "../components/brief/CopyButton";
import ShareLink from "../components/brief/ShareLink";
import { useProject } from "../store/projectStore";
type Content = Pick<Form, "intro" | "questions" | "strict"> & {
  brief: string;
  concepts: Concept[];
  hours: number;
};
type Job = { task?: string; state: string; result?: Partial<Content> };
export type Version = {
  designMode: Form["designMode"];
  history: { time: number; version: string; state: string; brief: string }[];
  messages: { time: number; sender: string; text: string }[];
  live: boolean;
  saved: number;
  restriction: string;
  content: Content;
  version: string;
  state: string;
  channel: string;
  recipient: string;
  sandbox: boolean;
  expiry: number | null;
  url: string;
  message: string;
  events: { event: string; time: number }[];
};
export default function Studio({
  item,
  days,
  designs,
  onReview,
  tab,
  jump,
  changed,
  onSync,
}: {
  tab: string;
  jump: (key: string) => void;
  changed: (v: boolean) => void;
  onSync: () => Promise<void>;
  item: Item;
  days: number;
  designs: boolean;
  onReview: (s: string) => void;
}) {
  const [v, set] = useState<Version>(),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [dirty, mark] = useState(false),
    [width, resize] = useState(1000),
    [preview, show] = useState(false),
    [undo, back] = useState<Content[]>([]),
    [redo, forward] = useState<Content[]>([]),
    [design, pick] = useState(""),
    [removed, exclude] = useState<Concept[]>([]),
    [refining, target] = useState("");
  const [job, track] = useState<Job>();
  const [cycle, poll] = useState(0);
  const project = useProject((s) => s.project);
  const id = item.id;
  useEffect(() => {
    let alive = true;
    api<Version>("studio", { action: "load", id })
      .then((r) => {
        if (alive) set(r);
      })
      .catch((e) => warn(e.message));
    return () => {
      alive = false;
    };
  }, [id]);
  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    function check() {
      api<Job>("suggestion", { action: "load", id })
        .then((next) => {
          if (!active) return;
          track(next);
          if (["Queued", "Working"].includes(next.state))
            timer = window.setTimeout(check, 3000);
        })
        .catch(() => {
          if (active) track({ state: "Check connection" });
        });
    }
    check();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [id, cycle]);
  useEffect(() => {
    changed(dirty);
    if (!dirty) return;
    function protect(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty, changed]);
  useEffect(() => {
    if (!v || !dirty || busy || refining || error || v.state !== "Draft")
      return;
    const timer = window.setTimeout(() => {
      const snapshot = v.content;
      wait(true);
      api<{ version: string }>("studio", {
        action: "save",
        id,
        version: v.version,
        content: snapshot,
      })
        .then((r) => {
          set((prev) =>
            prev
              ? { ...prev, version: r.version, saved: Date.now() / 1000 }
              : prev,
          );
          mark(false);
          return onSync();
        })
        .catch((e) => warn(e.message))
        .finally(() => wait(false));
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [id, v, dirty, busy, refining, error, onSync]);
  useEffect(() => {
    if (item.state !== "Submitted") return;
    let active = true;
    api<Version>("studio", { action: "load", id })
      .then((r) => {
        if (active)
          set((current) =>
            current && current.version === r.version
              ? { ...current, state: r.state, events: r.events }
              : current,
          );
      })
      .catch((e) => warn(e.message));
    return () => {
      active = false;
    };
  }, [id, item.state]);
  const [delivery, reportDelivery] = useState("");
  const [ready, prepareDelivery] = useState(false);
  useEffect(() => {
    reportDelivery("");
    prepareDelivery(false);
  }, [id, v?.version]);
  if (!v) return <p role="status">{error || "Preparing draft…"}</p>;
  const {
    content: d,
    version,
    state,
    sandbox,
    channel,
    recipient,
    message,
    url,
  } = v;
  const draft = state === "Draft",
    pending = state === "Awaiting sending approval";
  const manual =
    v.live && (sandbox || (channel === "manual" && !id.startsWith("in_")));
  async function shareGmail() {
    if (busy || !v || !v.expiry || !url || !message.includes(url)) return;
    const until = v.expiry * 1000;
    const controller = new AbortController();
    const key = "briefready.delivery." + version;
    wait(true);
    warn("");
    try {
      const to = address(recipient);
      if (until <= Date.now()) throw Error("This invitation has expired.");
      if (sessionStorage.getItem(key))
        throw Error(
          "Already attempted in this tab. Check Gmail Sent before sharing again.",
        );
      if (!ready) {
        await loadDeliveryGoogle();
        prepareDelivery(true);
        return;
      }
      const session = await authorizeDelivery({ controller, until });
      const from = address((await gmail(session, "profile")).emailAddress);
      if (
        !confirm(
          "Send this questionnaire from " +
            from +
            " to " +
            to +
            " now?\n\n" +
            message,
        )
      )
        return;
      if (pending)
        await api("studio", {
          action: "release",
          mode: "manual",
          id,
          version,
          message,
          recipient,
        });
      const fresh = await api<Version>("studio", { action: "load", id });
      set(fresh);
      if (
        fresh.version !== version ||
        fresh.state !== "Manual sharing approved" ||
        fresh.recipient !== recipient ||
        fresh.message !== message ||
        fresh.url !== url ||
        until <= Date.now()
      )
        throw Error("Delivery details changed. Review the current invitation.");
      sessionStorage.setItem(key, "attempted");
      reportDelivery("Sending through Gmail...");
      try {
        await sendMail(session, from, to, "Project questionnaire", message);
        reportDelivery("Gmail accepted the invitation to " + to + ".");
      } catch (e) {
        reportDelivery(
          "Delivery unconfirmed. Check Gmail Sent before sharing again.",
        );
        throw e;
      }
      await onSync();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      controller.abort();
      wait(false);
    }
  }
  const gmailSharing =
    gmailAvailable &&
    !sandbox &&
    channel === "manual" &&
    url &&
    v.expiry &&
    v.expiry * 1000 > Date.now() ? (
      <div>
        {delivery ? (
          <p role="status">{delivery}</p>
        ) : (
          <>
            <button
              type="button"
              className="primary"
              disabled={busy || !message.includes(url)}
              onClick={shareGmail}
            >
              {ready ? "Approve and send with Gmail" : "Share via Gmail"}
            </button>
            <p>
              Send to {recipient}. Review the message and confirm after choosing
              your Google account. Manual sharing stays available.
            </p>
          </>
        )}
      </div>
    ) : null;
  function edit(p: Partial<Content>) {
    if (!v) return;
    back([...undo.slice(-24), v.content]);
    forward([]);
    warn("");
    set({ ...v, content: { ...v.content, ...p } });
    mark(true);
  }
  async function generateQuestions() {
    if (
      busy ||
      refining ||
      !confirm(
        "Replace the draft questions using AI? The request, client name and industry will go to Groq or Cloudflare. You can undo this change.",
      )
    )
      return;
    wait(true);
    warn("");
    try {
      const { form } = await api<{ form: Form }>("generate-questions", {
        consent: true,
        source: item.text,
        client: item.client.slice(0, 80),
        industry: item.industry.slice(0, 80),
      });
      if (!form.generated)
        throw Error(
          "AI could not generate questions. Your current draft is unchanged.",
        );
      edit({ questions: form.questions });
      show(false);
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function refine(ids: string[], concept = false) {
    const refinement = prompt(
      "Optional refinement. Continue only with consent to send the filtered request and selected content to the configured AI providers.",
    );
    if (refinement === null || busy || refining) return;
    target(ids[0]);
    warn("");
    try {
      const r = await api<{
        concept?: Concept;
        questions?: { label: string; reason: string }[];
      }>("directions", {
        id,
        action: "load",
        consent: true,
        task: concept ? "concepts" : "analysis",
        content: d,
        selected: ids,
        refinement,
      });
      if (
        !confirm(
          "Apply this proposal?\n" +
            (r.concept?.headline ||
              r.questions?.map((q) => q.label).join("\n")),
        )
      )
        return;
      if (r.concept)
        edit({
          concepts: d.concepts.map((x) =>
            x.style === ids[0] ? r.concept! : x,
          ),
        });
      else if (r.questions) {
        let i = 0;
        edit({
          questions: d.questions.map((x) =>
            ids.includes(x.id)
              ? {
                  ...x,
                  label: r.questions![i].label,
                  reason: r.questions![i++].reason,
                }
              : x,
          ),
        });
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      target("");
    }
  }
  async function act(action: string, mode?: string) {
    if (busy) return;
    wait(true);
    warn("");
    try {
      if (["directions", "analysis", "revision"].includes(action)) {
        await api("suggest", {
          action: "load",
          id,
          consent: true,
          ...(id.startsWith("in_") && action === "analysis"
            ? { approvedText: item.text }
            : {}),
          task: action === "directions" ? "concepts" : action,
        });
        poll((n) => n + 1);
        return;
      }
      if (action === "dismiss") {
        await api("suggestion", { action: "cancel", id });
        poll((n) => n + 1);
        return;
      }
      if (action !== "load")
        await api("studio", {
          action: action === "followup" ? "reopen" : action,
          id,
          version,
          ...(action === "followup"
            ? {
                content: {
                  ...d,
                  intro:
                    "Please confirm these remaining details for " +
                    item.title +
                    ".",
                  questions: pendingQs.length
                    ? pendingQs.map((q) => ({ ...q, when: "" }))
                    : [
                        {
                          id: "more",
                          label:
                            "What should we add or change before we finalize the brief?",
                          options: [],
                          when: "",
                        },
                      ],
                },
              }
            : {}),
          ...(["save", "approve"].includes(action) ? { content: d } : {}),
          ...(mode ? { mode, message, recipient } : {}),
        });
      const fresh = await api<Version>("studio", { action: "load", id });
      set(fresh);
      mark(false);
      if (action !== "save") {
        back([]);
        forward([]);
        exclude([]);
        show(false);
      }
      if (["approve", "reopen", "cancel", "followup"].includes(action))
        jump("invite");
      await onSync();
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const form = {
    ...d,
    designMode: v.designMode,
    title: item.title,
    client: item.client,
    industry: item.industry,
    styles: d.concepts.map((c) => c.style),
    product: "",
    days: d.strict ? 0 : days,
    designs: designs && !d.strict,
    sandbox,
  };
  const replies = item.conversations.flatMap((c) =>
    c.body ? [describe(c.body)] : [],
  );
  const decisions = new Map<string, string>();
  const changes = new Set<string>();
  for (const m of [...item.conversations].reverse()) {
    for (const t of m.body?.turns || []) {
      const old = decisions.get(t.question);
      if (
        (old && old !== t.answer) ||
        /\b(instead|actually|also add|change|replace|no longer)\b/i.test(
          t.answer,
        )
      )
        changes.add(t.question);
      if (!/^(skip|not sure|unknown)$/i.test(t.answer))
        decisions.set(t.question, t.answer);
    }
  }
  const pendingQs = d.questions.filter(
    (q) =>
      !decisions.has(q.label) &&
      (!q.when ||
        decisions.get(d.questions.find((x) => x.id === "gate")?.label || "") ===
          "Yes"),
  );
  const revised = [
    d.brief.split("\n\nPending decisions\n")[0],
    "Latest client decisions",
    ...[...decisions].map(([q, a]) => q + " — " + a),
    "Still open",
    pendingQs.map((q) => q.label).join("\n") ||
      "No unanswered fields. Confirm scope before approval.",
    "Check for changes",
    ...(changes.size
      ? [...changes]
      : ["No change markers found. Check against the original request."]),
    "Source responses and design preferences",
    ...replies,
  ].join("\n\n");
  const add = (label: string) =>
    edit({
      questions: [
        ...d.questions,
        { id: "extra_" + crypto.randomUUID(), label, when: "", options: [] },
      ],
    });
  return (
    <div className="studio" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <div className="flow">
        {[
          "Request",
          "Analysis",
          "Draft",
          "Draft approval",
          "Sending approval",
          "Client response",
          "Final brief",
        ].map((name, i) => {
          const step =
            item.snapshot?.approvedAt &&
            item.snapshot.approvedAt >= (item.conversations[0]?.created || 0) &&
            state === "Submitted"
              ? 7
              : state === "Submitted"
                ? 6
                : pending
                  ? 4
                  : ["Expired", "Revoked"].includes(state)
                    ? 2
                    : draft
                      ? !version || dirty
                        ? 2
                        : 3
                      : 5;
          return (
            <button
              key={name}
              disabled={i > step}
              aria-current={i === step ? "step" : undefined}
              onClick={() =>
                jump(
                  [
                    "source",
                    "source",
                    "invite",
                    "invite",
                    "invite",
                    "chat",
                    "notes",
                  ][i],
                )
              }
            >
              <b>{i < step ? "✓" : i + 1}</b>
              {name}
            </button>
          );
        })}
      </div>
      <div className="row">
        <small>
          {sandbox ? "Simulation · " : ""}
          {state} · {version ? "v. " + version.slice(0, 8) : "New form"}
          {dirty
            ? " · Unsaved changes"
            : v.saved
              ? " · Saved " + new Date(v.saved * 1000).toLocaleString()
              : ""}
        </small>
        {draft && ["invite", "designs", "source"].includes(tab) && (
          <div className="actions">
            <button
              disabled={!undo.length || busy}
              onClick={() => {
                forward([d, ...redo]);
                set({ ...v, content: undo[undo.length - 1] });
                back(undo.slice(0, -1));
                mark(true);
              }}
            >
              Undo
            </button>
            <button
              disabled={!redo.length || busy}
              onClick={() => {
                back([...undo, d]);
                set({ ...v, content: redo[0] });
                forward(redo.slice(1));
                mark(true);
              }}
            >
              Redo
            </button>
            {v.live && tab === "invite" && (
              <button
                type="button"
                disabled={busy || !!refining}
                onClick={generateQuestions}
              >
                Generate questions with AI
              </button>
            )}
            <button disabled={busy} onClick={() => show(!preview)}>
              {preview ? "Back to editor" : "Preview form"}
            </button>
            <button
              className="primary"
              disabled={busy || !!refining}
              onClick={() => act("save")}
            >
              Save draft
            </button>
          </div>
        )}
      </div>
      {tab === "history" && <Trail v={v} item={item} jump={jump} />}
      {tab === "" && (
        <div className="panel row">
          <div>
            <small>
              {item.industry} · {channel}
            </small>
            <h2>{draft ? "Prepare your client form" : state}</h2>
            <p>
              {d.questions.length} questions · {d.concepts.length} design
              concepts
            </p>
          </div>
          <button
            className="primary"
            onClick={() => jump(state === "Submitted" ? "chat" : "invite")}
          >
            {state === "Submitted" ? "Review responses" : "Open questionnaire"}
          </button>
        </div>
      )}
      {(tab === "source" || (tab === "" && /^(sim_|in_)/.test(id))) && (
        <div className="pair">
          <div className="panel">
            <h2>Original conversation</h2>
            <blockquote style={{ whiteSpace: "pre-wrap" }}>
              {item.text}
            </blockquote>
            {id.startsWith("in_") && draft && (
              <div className="selectionApproval">
                <p>
                  Only the original selection above and its industry hint can go
                  to AI. Linked updates, replies and other inbox messages are
                  excluded.
                </p>
                {v.live ? (
                  <button
                    className="primary"
                    disabled={
                      busy || ["Queued", "Working"].includes(job?.state || "")
                    }
                    onClick={() => {
                      if (
                        confirm(
                          "Approve sending the selected text above to the configured AI providers for a proposed brief, questions and designs? Make sure you have permission. No message will be sent to the client.",
                        )
                      )
                        void act("analysis");
                    }}
                  >
                    Approve selection and generate AI brief
                  </button>
                ) : (
                  <p>
                    AI is unavailable on this server. You can edit the local
                    draft.
                  </p>
                )}
              </div>
            )}
            {v.messages.map((m, i) => (
              <details key={i}>
                <summary>
                  {m.sender} · {new Date(m.time * 1000).toLocaleString()}
                </summary>
                {m.text}
              </details>
            ))}
          </div>
          <div className="panel">
            <h2>Initial brief</h2>
            <small>
              Review suggestions against the source. Unknowns need confirmation.
            </small>
            {d.brief
              .split("\n")
              .filter((line) => line.includes(" · "))
              .slice(0, 14)
              .map((line, i) => (
                <details key={i}>
                  <summary
                    className={
                      /unknown|ambiguous/i.test(line)
                        ? "amber"
                        : /contradiction/i.test(line)
                          ? "red"
                          : ""
                    }
                  >
                    {line}
                  </summary>
                  <blockquote>{item.text}</blockquote>
                </details>
              ))}
            <label>
              Private requirements
              <textarea
                readOnly={!draft}
                rows={12}
                value={d.brief}
                onChange={(e) => edit({ brief: e.target.value })}
              />
            </label>
          </div>
        </div>
      )}
      {job && job.state !== "Idle" && (
        <div className="panel">
          <p role="status">
            AI suggestion · {job.task} · {job.state}
          </p>
          {job.result ? (
            <details>
              <summary>Review suggestion before applying</summary>
              <p style={{ whiteSpace: "pre-wrap" }}>{job.result.brief}</p>
              {job.result.questions?.map((q) => (
                <p key={q.id}>{q.label}</p>
              ))}
              {job.result.concepts && (
                <Concepts
                  form={{
                    ...form,
                    concepts: job.result.concepts,
                    styles: job.result.concepts.map((c) => c.style),
                  }}
                  choices={{}}
                />
              )}
              <button
                disabled={busy || (!draft && job.task !== "revision")}
                onClick={() => {
                  if (
                    !job.result ||
                    !confirm(
                      "Replace the corresponding draft fields with this suggestion? Review and save separately.",
                    )
                  )
                    return;
                  if (job.task === "revision")
                    onReview([job.result.brief, ...replies].join("\n\n"));
                  else edit(job.result);
                  void act("dismiss");
                }}
              >
                Apply suggestion
              </button>
            </details>
          ) : (
            <p>
              Saved drafts stay available. Retry failed requests using the
              original action.
            </p>
          )}
          {["Failed", "Interrupted", "Rate limited", "Unavailable"].includes(
            job.state,
          ) &&
            manual &&
            job.task && (
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Retry this request with the same provider permissions?",
                    )
                  )
                    void act(
                      job.task === "concepts" ? "directions" : job.task!,
                    );
                }}
              >
                Retry failed stage
              </button>
            )}
          <button onClick={() => poll((n) => n + 1)}>Check progress</button>
          <button disabled={busy} onClick={() => act("dismiss")}>
            Discard suggestion
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Working…</p>}
      {refining && <p role="status">Refining {refining}…</p>}
      {["invite", "designs", "chat", "notes", "source"].includes(tab) && (
        <fieldset
          disabled={busy || !!refining}
          style={{ border: 0, minWidth: 0, padding: 0, margin: 0 }}
        >
          {["invite", "designs", "source"].includes(tab) && (
            <>
              {preview && (
                <div className="previewFrame">
                  <div className="actions">
                    {[
                      ["Desktop", 1000],
                      ["Tablet", 720],
                      ["Mobile", 360],
                    ].map(([name, n]) => (
                      <button
                        key={name}
                        aria-pressed={width === n}
                        onClick={() => resize(+n)}
                      >
                        {name}
                      </button>
                    ))}
                    <button onClick={() => show(false)}>Close preview</button>
                  </div>
                  <div style={{ maxWidth: width, margin: "auto" }}>
                    <Portal preview={form} />
                  </div>
                </div>
              )}
              {!preview && draft && (
                <>
                  {tab === "invite" && (
                    <>
                      <label>
                        Client introduction
                        <textarea
                          maxLength={600}
                          value={d.intro}
                          onChange={(e) => edit({ intro: e.target.value })}
                        />
                      </label>
                    </>
                  )}
                  {manual && (
                    <button
                      onClick={() =>
                        confirm(
                          "With permission, send the filtered request to configured AI providers and replace the brief, questions and concepts? Check the result before saving.",
                        ) && act("analysis")
                      }
                    >
                      Analyze and personalize with AI
                    </button>
                  )}
                  {tab === "invite" && (
                    <>
                      <Fields
                        questions={d.questions}
                        update={(questions) => edit({ questions })}
                        refine={manual ? (ids) => refine(ids) : undefined}
                      />
                      {project?.questions
                        .filter(
                          (q) =>
                            q.status === "open" &&
                            !d.questions.some((x) => x.label === q.text),
                        )
                        .map((q) => (
                          <button key={q.text} onClick={() => add(q.text)}>
                            Add · {q.text}
                          </button>
                        ))}
                    </>
                  )}
                  {tab !== "source" && (
                    <>
                      <h2>
                        {v.designMode === "website"
                          ? "Website templates"
                          : "Visual themes"}
                      </h2>
                      {manual && (
                        <button
                          onClick={() =>
                            confirm(
                              "Send a filtered copy of the original request to the configured AI providers and replace these concepts? Only proceed with client permission.",
                            ) && act("directions")
                          }
                        >
                          Suggest designs with AI
                        </button>
                      )}
                      <Concepts
                        form={form}
                        choices={{}}
                        edit={(c) => pick(c.style)}
                      />
                      {d.concepts
                        .filter((c) => c.style === design)
                        .map((c) => (
                          <DesignTools
                            website={v.designMode === "website"}
                            key={c.style}
                            c={c}
                            update={(patch) =>
                              edit({
                                concepts: d.concepts.map((x) =>
                                  x === c ? { ...x, ...patch } : x,
                                ),
                              })
                            }
                            remove={
                              d.concepts.length === 1
                                ? undefined
                                : () => {
                                    exclude([...removed, c]);
                                    edit({
                                      concepts: d.concepts.filter(
                                        (x) => x !== c,
                                      ),
                                    });
                                  }
                            }
                            refine={
                              manual ? () => refine([c.style], true) : undefined
                            }
                          />
                        ))}
                      {removed
                        .filter(
                          (c) => !d.concepts.some((x) => x.style === c.style),
                        )
                        .map((c) => (
                          <button
                            key={c.style}
                            onClick={() => {
                              edit({ concepts: [...d.concepts, c] });
                              exclude(removed.filter((x) => x !== c));
                            }}
                          >
                            Include {c.style}
                          </button>
                        ))}
                    </>
                  )}
                  {tab === "invite" && (
                    <>
                      <label>
                        Expires in hours
                        <input
                          type="number"
                          min="1"
                          max="720"
                          value={d.hours}
                          onChange={(e) =>
                            edit({ hours: Number(e.target.value) })
                          }
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={d.strict}
                          onChange={(e) => edit({ strict: e.target.checked })}
                        />
                        Manual handoff only · no response upload
                      </label>
                    </>
                  )}
                </>
              )}
              {tab === "invite" && draft && (
                <div className="panel checkpoint">
                  <small className="kicker">Approval 1 of 2</small>
                  <h2>Review {item.title}</h2>
                  <p>
                    {item.client} · {item.industry} · {d.questions.length}{" "}
                    questions · {d.concepts.length} designs
                  </p>
                  <details>
                    <summary>Private brief and requirements</summary>
                    <pre>{d.brief}</pre>
                  </details>
                  <p>
                    {dirty || !version
                      ? "Save the form for server validation."
                      : "Saved version validated."}{" "}
                    Approving this draft does not send anything to your client.
                  </p>
                  <button
                    className="primary"
                    disabled={dirty || !version}
                    onClick={() => act("approve")}
                  >
                    Approve draft
                  </button>
                </div>
              )}
              {!draft && (
                <div className="panel">
                  <div className="row">
                    <h2>
                      {item.client} · {state}
                    </h2>
                    <button onClick={() => show(!preview)}>
                      {preview ? "Close form" : "Preview approved form"}
                    </button>
                  </div>
                  <p>
                    {d.strict
                      ? "No response upload"
                      : days
                        ? "Replies retained for " + days + " days"
                        : "Collect temporary replies within 24 hours"}{" "}
                    · {item.email}
                  </p>
                  {v.expiry && (
                    <p>Expires {new Date(v.expiry * 1000).toLocaleString()}</p>
                  )}
                  {pending ? (
                    <>
                      <h3>Approval 2 · Review delivery</h3>
                      <p>
                        The link remains inactive until you approve delivery or
                        manual sharing.
                      </p>
                      {v.restriction && (
                        <p className="amber">{v.restriction}</p>
                      )}
                      <p>
                        {channel} · {recipient}
                      </p>
                      <label>
                        Outgoing message
                        <textarea
                          rows={7}
                          maxLength={1800}
                          value={message}
                          onChange={(e) =>
                            set({ ...v, message: e.target.value })
                          }
                        />
                      </label>
                      {sandbox ? (
                        <button onClick={() => act("release", "sandbox")}>
                          Approve simulated send
                        </button>
                      ) : (
                        <>
                          {!v.restriction &&
                            channel !== "manual" &&
                            channel !== "whatsapp" &&
                            channel !== "instagram" && (
                              <button
                                className="primary"
                                onClick={() =>
                                  confirm(
                                    "Send this exact message to " +
                                      recipient +
                                      " via " +
                                      channel +
                                      " now?",
                                  ) && act("release", "provider")
                                }
                              >
                                Approve and send via {channel}
                              </button>
                            )}
                          {gmailSharing}
                          <button
                            disabled={busy}
                            onClick={() => act("release", "manual")}
                          >
                            Approve manual sharing
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    url &&
                    [
                      "Simulated",
                      "Manual sharing approved",
                      "Accepted by provider",
                    ].includes(state) && (
                      <>
                        <input readOnly aria-label="Private link" value={url} />
                        {!sandbox &&
                          v.expiry &&
                          v.expiry * 1000 > Date.now() && (
                            <ShareLink
                              key={version}
                              url={url}
                              expires={v.expiry}
                            />
                          )}
                        <CopyButton label="Copy invitation link" text={url} />
                        <CopyButton label="Copy message" text={message} />
                        {state === "Manual sharing approved" && gmailSharing}
                      </>
                    )
                  )}
                  {!draft && (
                    <button
                      disabled={busy || state === "Sending"}
                      onClick={() =>
                        confirm(
                          "This change will require the draft to be approved again before the questionnaire can be sent. Revoke the link now?",
                        ) && act("reopen")
                      }
                    >
                      Revoke and edit
                    </button>
                  )}
                  {pending && (
                    <button
                      onClick={() =>
                        confirm("Cancel delivery and revoke this link?") &&
                        act("cancel")
                      }
                    >
                      Cancel delivery
                    </button>
                  )}
                  {state === "Delivery unknown" && (
                    <p role="alert">
                      Check your original channel before taking further action.
                      This send will not be retried.
                    </p>
                  )}
                </div>
              )}
            </>
          )}
          {state === "Submitted" && replies.length > 0 && (
            <button
              onClick={() => {
                if (
                  confirm(
                    "Start a new form using the open questions? Your previous answers stay in history. Both approvals will be required again.",
                  )
                )
                  void act("followup");
              }}
            >
              Create follow-up questions
            </button>
          )}
          {replies.length > 0 && (
            <details>
              <summary>Review updated brief</summary>
              {manual && (
                <button
                  onClick={() =>
                    confirm(
                      "Send the filtered original and up to three saved replies to AI providers for comparison? Confirm client permission first.",
                    ) && act("revision")
                  }
                >
                  Compare answers with AI
                </button>
              )}
              <p style={{ whiteSpace: "pre-wrap" }}>{revised}</p>
              <button onClick={() => onReview(revised)}>
                Use in business draft
              </button>
            </details>
          )}
          <button
            onClick={() => (!dirty || confirm("Discard edits?")) && act("load")}
          >
            Reload form
          </button>
        </fieldset>
      )}
    </div>
  );
}
