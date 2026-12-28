import type { Item } from "./service";

export function normalizeMessage(text: string) {
  return text
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\t \u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
function key(text: string) {
  return normalizeMessage(text).toLowerCase().replace(/\s+/g, " ");
}
export function routeMessage(email: string, text: string, projects: Item[]) {
  const sender = email.toLowerCase().trim();
  const matches = projects.filter((p) => p.email.toLowerCase() === sender);
  const message = key(text);
  const duplicate = matches.find((p) =>
    [
      p.text,
      p.snapshot?.text,
      ...(p.snapshot?.project?.sources.map((s) => s.text) ?? []),
    ].some((s) => s && key(s) === message),
  );
  if (duplicate) return { kind: "Duplicate", matches, duplicate };
  const irrelevant =
    /\b(unsubscribe|claim your prize|free followers|earn money fast|winning ticket)\b|^(hi|hello|hey|good morning|how are you|happy birthday)[!.? ]*$/.test(
      message,
    );
  const work =
    /\b(website|branding|design|app|logo|video|photography|freelance|landing page|redesign|project|illustration|campaign|store|brochure)\b/.test(
      message,
    );
  const intent =
    /\b(need|want|build|create|looking for|hire|quote|budget|can you|could you|help us|deadline)\b/.test(
      message,
    );
  const change =
    /\b(update|change|instead|add|remove|revise|also|replace|revised)\b/.test(
      message,
    );
  const kind = irrelevant
    ? "Likely unrelated"
    : matches.length === 1 && change
      ? "Possible update"
      : !matches.length && work && intent
        ? "New request"
        : "Review needed";
  return { kind, matches, duplicate: undefined };
}
