import { useState } from "react";
import Logo from "../components/layout/Logo";
import { api, describe, type Form } from "./service";
import { Showcase as Concepts } from "./Showcase";
import { Answer } from "./Fields";
export { Concepts };
export default function Portal({
  guest = false,
  token = "",
  preview,
}: {
  guest?: boolean;
  token?: string;
  preview?: Form;
}) {
  const [expiry, expires] = useState(0);
  const [form, set] = useState<Form | undefined>(preview),
    [grant, authorize] = useState(""),
    [notice, show] = useState(""),
    [error, warn] = useState(""),
    [code, enter] = useState(""),
    [busy, wait] = useState(false);
  const [answers, answer] = useState<Record<string, string>>({}),
    [choices, select] = useState<Record<string, string>>({}),
    [feedback, write] = useState(""),
    [round, go] = useState(0),
    [done, finish] = useState(false);
  const [none, decline] = useState(false);
  const qs =
    form?.questions.filter((q) => !q.when || answers.gate === "Yes") || [];
  const initial = qs
    .filter((q) => !q.when)
    .sort((a, b) => Number(b.id === "gate") - Number(a.id === "gate"));
  const groups = [];
  const count = Math.ceil(initial.length / 5);
  for (let i = 0; i < count; i++) {
    groups.push(
      initial.slice(
        Math.ceil((i * initial.length) / count),
        Math.ceil(((i + 1) * initial.length) / count),
      ),
    );
  }
  const conditional = qs.filter((q) => q.when);
  if (conditional.length) groups.splice(1, 0, conditional);
  const rounds = groups.length;
  const current = groups[round] || [];
  const body = {
    turns: qs.map((q) => ({
      id: q.id,
      question: q.label,
      answer: answers[q.id] || "Skip",
    })),
    choices,
    feedback:
      (none ? "None of these designs match what I want. " : "") + feedback,
  };
  async function send(action: string) {
    if (busy || preview) return;
    wait(true);
    warn("");
    try {
      const result = await api<{
        expires: number;
        notice: string;
        form: Form;
        grant: string;
        received: boolean;
      }>(guest ? "guest-client" : "client", {
        action,
        token,
        code,
        grant,
        ...(action === "submit"
          ? {
              answers: Object.fromEntries(
                qs.map((q) => [q.id, answers[q.id] || ""]),
              ),
              choices,
              feedback: body.feedback,
            }
          : {}),
      });
      if (action === "challenge") show(result.notice);
      if (action === "open") {
        set(result.form);
        expires(result.expires);
      }
      if (action === "verify") {
        set(result.form);
        authorize(result.grant);
        enter("");
      }
      if (result.received) {
        finish(true);
        authorize("");
        answer({});
        select({});
        write("");
      }
    } catch (e) {
      const msg = (e as Error).message;
      warn(
        msg.includes("Access unavailable")
          ? "This link is invalid, expired, revoked or already used. Ask your freelancer for a new link."
          : msg,
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="hub clientForm">
      <Logo />
      <section className="panel">
        {done ? (
          <>
            <h2>Your answers were delivered.</h2>
            <p>
              Thank you! Your project requirements and design preferences have
              been submitted successfully.
            </p>
          </>
        ) : guest && !form ? (
          <>
            <h1>Client questionnaire</h1>
            <p>
              This one-use guest invitation needs no account. Only submit if you
              recognise the sender. Do not enter passwords or sensitive
              information.
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={() => send("open")}
            >
              Open questionnaire
            </button>
          </>
        ) : !form ? (
          <>
            <h1>Private invitation</h1>
            <p>
              No registration required. Verify the email address the freelancer
              invited to see the project.
            </p>
            <button disabled={busy} onClick={() => send("challenge")}>
              {notice ? "Request a new code" : "Send verification code"}
            </button>
            {notice && (
              <>
                <p>{notice}</p>
                <label>
                  Verification code
                  <input value={code} onChange={(e) => enter(e.target.value)} />
                </label>
                <button
                  className="primary"
                  disabled={busy || !code}
                  onClick={() => send("verify")}
                >
                  Verify
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <small>
              {preview ? "Preview only · " : ""}
              {form.title}
            </small>
            <h2>
              Let’s plan{" "}
              {form.designMode === "website" ? "the website" : "the project"}{" "}
              for {form.client}.
            </h2>
            <progress
              value={round + 1}
              max={rounds + 2}
              aria-label="Questionnaire progress"
            />
            {form.sandbox && <strong>Sandbox · fictional project</strong>}
            <p>{form.intro}</p>
            <p>
              {guest
                ? "Your answers are visible to the guest who created this form until " +
                  new Date(expiry * 1000).toLocaleString() +
                  ". "
                : form.strict
                  ? "Manual handoff. Your answers stay in this tab until you copy them."
                  : form.days
                    ? "The freelancer can revisit your answers for " +
                      form.days +
                      " days."
                    : "History off. Encrypted delivery expires after collection or 24 hours, whichever comes first."}{" "}
              {form.designs &&
                "Selected design attributes are also saved for 30 days."}{" "}
              Skip confidential details. The freelancer may review answers using
              AI.
            </p>
            {round < rounds ? (
              <>
                <h3>
                  Round {round + 1} of {rounds}
                </h3>
                <p>Fields marked * are required.</p>
                {current.map((q) => (
                  <Answer
                    key={q.id}
                    q={q}
                    value={answers[q.id] || ""}
                    change={(x) => answer({ ...answers, [q.id]: x })}
                  />
                ))}
                {current.some(
                  (q) => q.required !== false && !answers[q.id]?.trim(),
                ) && (
                  <p role="status">Complete the required fields to continue.</p>
                )}
              </>
            ) : round === rounds ? (
              <>
                <h3>
                  Compare{" "}
                  {form.designMode === "website"
                    ? "website templates"
                    : "visual themes"}
                </h3>
                <p>
                  Choose individual details across examples, or leave them open.
                  Click a preview to enlarge it.
                </p>
                <Concepts
                  form={{
                    ...form,
                    styles: [...form.styles].sort(
                      (a, b) =>
                        Number(b === answers.branding) -
                        Number(a === answers.branding),
                    ),
                  }}
                  choices={choices}
                  change={(v) => {
                    select(v);
                    decline(false);
                  }}
                />
                <label>
                  <input
                    type="checkbox"
                    checked={none}
                    onChange={(e) => {
                      decline(e.target.checked);
                      if (e.target.checked) select({});
                    }}
                  />{" "}
                  None of these designs match what I want.
                </label>
                <label>
                  Other requirements or design feedback
                  <textarea
                    maxLength={250}
                    value={feedback}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
              </>
            ) : (
              <>
                <h3>Review your answers</h3>
                {body.turns.map((t) => (
                  <div key={t.id} className="answerField">
                    <strong>{t.question}</strong>
                    <p>{t.answer}</p>
                  </div>
                ))}
                {Object.entries(choices).map(([k, v]) => (
                  <p key={k}>
                    {k} · {v}
                  </p>
                ))}
                <p>{body.feedback}</p>
              </>
            )}
            <div className="actions">
              {round > 0 && (
                <button disabled={busy} onClick={() => go(round - 1)}>
                  Back
                </button>
              )}
              {round <= rounds ? (
                <button
                  className="primary"
                  disabled={current.some(
                    (q) => q.required !== false && !answers[q.id]?.trim(),
                  )}
                  onClick={() => {
                    go(round + 1);
                    if (!preview) window.scrollTo(0, 0);
                  }}
                >
                  Continue
                </button>
              ) : preview ? (
                <button disabled>Submit answers · Preview only</button>
              ) : form.strict ? (
                <button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(describe(body));
                      show("Copied. Send directly to your freelancer.");
                    } catch {
                      warn("Select your answers and copy manually.");
                    }
                  }}
                >
                  Copy for manual delivery
                </button>
              ) : (
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() => send("submit")}
                >
                  Submit answers
                </button>
              )}
            </div>
            {form.strict && round > rounds && (
              <p>
                {notice.startsWith("Copied")
                  ? notice
                  : "No response will be uploaded."}
              </p>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}
