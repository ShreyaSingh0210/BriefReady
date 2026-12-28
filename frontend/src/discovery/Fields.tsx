import { useState } from "react";
import { ChevronUp, ChevronDown, Copy, Trash2, Plus } from "lucide-react";
import type { Form } from "./service";
type Q = Form["questions"][number];
const types: Record<string, string> = {
  text: "Short text",
  long: "Paragraph",
  single: "Single choice",
  multi: "Multiple choice",
  select: "Dropdown",
  yesno: "Yes / No",
  date: "Date",
  number: "Number",
  color: "Colour",
};
export function Fields({
  questions,
  update,
  refine,
}: {
  questions: Q[];
  update: (q: Q[]) => void;
  refine?: (ids: string[]) => void;
}) {
  const [selected, pick] = useState("");
  const q = questions.find((x) => x.id === selected) || questions[0];
  const at = questions.indexOf(q);
  const patch = (data: Partial<Q>) =>
    update(questions.map((x) => (x === q ? { ...q, ...data } : x)));
  function insert(copy = false) {
    const value = {
      ...(copy
        ? q
        : { label: "", options: [], when: "", section: q?.section || "" }),
      id: "q" + crypto.randomUUID(),
    };
    update([...questions.slice(0, at + 1), value, ...questions.slice(at + 1)]);
    pick(value.id);
  }
  function move(to: number) {
    const next = [...questions];
    next.splice(at, 1);
    next.splice(to, 0, q);
    update(next);
    pick(q.id);
  }
  const sections = [...new Set(questions.map((x) => x.section || ""))];
  function shift(step: number) {
    const i = sections.indexOf(q.section || "");
    sections.splice(i, 1);
    sections.splice(i + step, 0, q.section || "");
    update(
      sections.flatMap((name) =>
        questions.filter((x) => (x.section || "") === name),
      ),
    );
    pick(q.id);
  }
  const kind = q?.kind || "text";
  return (
    <div className="builder">
      <div className="questionList">
        <div className="row">
          <strong>Questions · {questions.length}</strong>
          <button disabled={questions.length >= 38} onClick={() => insert()}>
            <Plus />
            Add question
          </button>
        </div>
        {questions.map((x, i) => (
          <button key={x.id} aria-pressed={x === q} onClick={() => pick(x.id)}>
            <b>{i + 1}</b>
            <div>
              {x.section && <small>{x.section}</small>}
              {x.label || "Untitled question"}
            </div>
          </button>
        ))}
      </div>
      {q && (
        <div className="fieldConfig">
          {sections.length > 1 && (
            <div className="actions">
              <button
                disabled={sections[0] === (q.section || "")}
                onClick={() => shift(-1)}
              >
                Section up
              </button>
              <button
                disabled={sections.at(-1) === (q.section || "")}
                onClick={() => shift(1)}
              >
                Section down
              </button>
            </div>
          )}
          <div className="row">
            <strong>Question {at + 1}</strong>
            <div className="actions">
              <button
                aria-label="Move up"
                disabled={!at}
                onClick={() => move(at - 1)}
              >
                <ChevronUp />
              </button>
              <button
                aria-label="Move down"
                disabled={at === questions.length - 1}
                onClick={() => move(at + 1)}
              >
                <ChevronDown />
              </button>
              <button
                aria-label="Duplicate question"
                disabled={questions.length >= 38}
                onClick={() => insert(true)}
              >
                <Copy />
              </button>
              <button
                aria-label="Remove question"
                disabled={
                  questions.length === 1 ||
                  (q.id === "gate" && questions.some((x) => x.when))
                }
                onClick={() => update(questions.filter((x) => x !== q))}
              >
                <Trash2 />
              </button>
            </div>
          </div>
          <label>
            Question text
            <textarea
              maxLength={260}
              value={q.label}
              onChange={(e) => patch({ label: e.target.value })}
            />
          </label>
          {q.reason && <p>Private suggestion · {q.reason}</p>}
          <div className="pair">
            <label>
              Field type
              <select
                value={kind}
                onChange={(e) =>
                  patch({
                    kind: e.target.value,
                    ...(e.target.value === "yesno"
                      ? { options: ["Yes", "No"] }
                      : {}),
                  })
                }
              >
                {Object.entries(types)
                  .filter(
                    ([k]) => q.id !== "gate" || ["text", "yesno"].includes(k),
                  )
                  .map(([k, name]) => (
                    <option key={k} value={k}>
                      {name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Section
              <input
                list="sections"
                placeholder="Add a section"
                maxLength={70}
                value={q.section || ""}
                onChange={(e) => patch({ section: e.target.value })}
              />
            </label>
            <datalist id="sections">
              {Array.from(
                new Set(questions.map((x) => x.section).filter(Boolean)),
              ).map((x) => (
                <option key={x} value={x} />
              ))}
            </datalist>
          </div>
          {["text", "single", "multi", "select"].includes(kind) && (
            <>
              <div className="row">
                <b>{kind === "text" ? "Suggested answers" : "Choices"}</b>
                <button
                  disabled={q.options.length >= 10}
                  onClick={() => patch({ options: [...q.options, ""] })}
                >
                  Add option
                </button>
              </div>
              {q.options.map((o, i) => (
                <div key={i} className="optionLine">
                  <input
                    aria-label={"Option " + (i + 1)}
                    value={o}
                    onChange={(e) =>
                      patch({
                        options: q.options.map((x, n) =>
                          n === i ? e.target.value : x,
                        ),
                      })
                    }
                  />
                  <button
                    aria-label={"Remove option " + (i + 1)}
                    onClick={() =>
                      patch({ options: q.options.filter((_, n) => n !== i) })
                    }
                  >
                    <Trash2 />
                  </button>
                </div>
              ))}
            </>
          )}
          <label>
            <input
              type="checkbox"
              checked={q.required !== false}
              onChange={(e) => patch({ required: e.target.checked })}
            />{" "}
            Required
          </label>
          {q.id !== "gate" && questions.some((x) => x.id === "gate") && (
            <label>
              <input
                type="checkbox"
                checked={!!q.when}
                onChange={(e) =>
                  patch({ when: e.target.checked ? "gate" : "" })
                }
              />{" "}
              Only if yes to “{questions.find((x) => x.id === "gate")?.label}”
            </label>
          )}
          {refine && (
            <div className="actions">
              <button onClick={() => refine([q.id])}>
                Regenerate question
              </button>
              {q.section && (
                <button
                  onClick={() =>
                    refine(
                      questions
                        .filter((x) => x.section === q.section)
                        .map((x) => x.id),
                    )
                  }
                >
                  Regenerate section
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export function Answer({
  q,
  value,
  change,
}: {
  q: Q;
  value: string;
  change: (s: string) => void;
}) {
  const kind = q.kind || "text";
  const options = kind === "yesno" ? ["Yes", "No"] : q.options;
  const label = q.label + (q.required === false ? " (optional)" : " *");
  return (
    <div className="answerField">
      {q.section && <small>{q.section}</small>}
      {["single", "yesno", "multi"].includes(kind) ? (
        <fieldset>
          <legend>{label}</legend>
          {options.map((x, i) => {
            const picked = value ? value.split(" | ") : [];
            return (
              <label key={i}>
                <input
                  type={kind === "multi" ? "checkbox" : "radio"}
                  name={q.id}
                  checked={kind === "multi" ? picked.includes(x) : value === x}
                  onChange={(e) =>
                    change(
                      kind !== "multi"
                        ? x
                        : (e.target.checked
                            ? [...picked, x]
                            : picked.filter((y) => y !== x)
                          ).join(" | "),
                    )
                  }
                />{" "}
                {x}
              </label>
            );
          })}
        </fieldset>
      ) : (
        <label>
          {label}
          {kind === "long" ? (
            <textarea
              maxLength={300}
              value={value}
              onChange={(e) => change(e.target.value)}
            />
          ) : kind === "select" ? (
            <select value={value} onChange={(e) => change(e.target.value)}>
              <option value="">Choose…</option>
              {options.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ) : (
            <input
              type={kind}
              maxLength={300}
              value={kind === "color" && !value ? "#222222" : value}
              onChange={(e) => change(e.target.value)}
            />
          )}
        </label>
      )}
      {kind === "color" && (
        <button onClick={() => change(value ? "" : "#222222")}>
          {value ? "Clear " + value : "Use displayed colour"}
        </button>
      )}
      {kind === "text" && (
        <div className="actions">
          {[
            ...new Set([
              ...options,
              "Not sure",
              "Not applicable",
              ...(q.required === false ? ["Skip"] : []),
            ]),
          ].map((x) => (
            <button
              key={x}
              aria-pressed={value === x}
              onClick={() => change(x)}
            >
              {x}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
