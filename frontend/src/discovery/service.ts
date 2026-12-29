import type { Project } from "../types/project";
import type { Draft } from "../store/projectStore";
export type Snapshot = {
  approvedAt?: number;
  text?: string;
  project?: Project;
  draft?: Draft;
  business: string;
  design: string;
};
export type Concept = {
  business?: string;
  motif?: string;
  accent?: string;
  background?: string;
  foreground?: string;
  spacing?: string;
  nav?: string;
  corners?: string;
  art?: string;
  bodyFont?: string;
  style: string;
  layout: string;
  palette: string;
  font: string;
  headline: string;
  action: string;
  sections: string[];
  rationale: string;
};
export type Conversation = {
  designMode?: "website" | "theme";
  version?: string;
  concepts?: Concept[];
  turns: { id: string; question: string; answer: string }[];
  choices: Record<string, string>;
  feedback: string;
};
export type Item = {
  stage: string;
  channel: string;
  formVersion: string;
  id: string;
  title: string;
  version: number;
  industry: string;
  client: string;
  email: string;
  text: string;
  state: string;
  updated: number;
  expiry: number | null;
  snapshot: Snapshot | null;
  preferences: Record<string, string>[];
  conversations: {
    id: string;
    created: number;
    expires: number;
    temporary: boolean;
    body: Conversation | null;
  }[];
};
export type Account = {
  name: string;
  email: string;
  workspace: string;
  days: number;
  briefs: boolean;
  designs: boolean;
  industries: string[];
  projects: Item[];
};
export type Form = {
  generated?: boolean;
  designMode?: "website" | "theme";
  concepts?: Concept[];
  sandbox?: boolean;
  industry: string;
  title: string;
  client: string;
  intro: string;
  days: number;
  strict: boolean;
  designs: boolean;
  product: string;
  styles: string[];
  questions: {
    id: string;
    label: string;
    options: string[];
    required?: boolean;
    when: string;
    kind?: string;
    section?: string;
    reason?: string;
  }[];
};
const pending = new Map<string, Promise<unknown>>();
export function api<T = unknown>(
  path: string,
  body: object,
  signal?: AbortSignal,
): Promise<T> {
  const action = (body as { action?: string }).action;
  const safe =
    !signal &&
    ["load", "list"].includes(action || "") &&
    ["studio", "workspace", "channels", "suggestion"].includes(path);
  const key = safe ? path + JSON.stringify(body) : "";
  if (safe && pending.has(key)) return pending.get(key) as Promise<T>;
  if (!safe && !signal) pending.clear();
  const call = request<T>(path, body, signal).finally(() => {
    if (safe && pending.get(key) === call) pending.delete(key);
  });
  if (safe) pending.set(key, call);
  return call;
}
async function request<T>(
  path: string,
  body: object,
  signal?: AbortSignal,
): Promise<T> {
  const r = await fetch(
    (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "") +
      "/private/" +
      path,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-BriefReady": "1" },
      credentials: "include",
      cache: "no-store",
      redirect: "error",
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(30000)])
        : AbortSignal.timeout(30000),
      body: JSON.stringify(body),
    },
  );
  const value = await r.json().catch(() => null);
  if (r.status === 401 && path !== "auth" && path !== "client")
    window.dispatchEvent(new Event("briefready-expired"));
  if (!r.ok || !value)
    throw Error(value?.message || "Workspace unavailable. Please retry.");
  return value;
}
export const load = () => api<Account>("workspace", { action: "load" });
export const describe = (b: Conversation) =>
  b.turns.map((t) => t.question + "\n" + t.answer).join("\n\n") +
  "\n" +
  Object.entries(b.choices)
    .map(([k, v]) => k + " · " + v)
    .join("\n") +
  "\n" +
  b.feedback +
  (b.concepts || [])
    .map(
      (c) =>
        "\n" +
        [
          c.style,
          ...(b.designMode === "theme"
            ? ["Visual theme", c.motif]
            : [c.layout]),
          c.business,
          c.palette,
          c.font,
          c.headline,
          c.action,
          ...c.sections,
        ]
          .filter(Boolean)
          .join(" / "),
    )
    .join("");
