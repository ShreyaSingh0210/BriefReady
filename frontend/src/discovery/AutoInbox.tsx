import { useState, useRef, useEffect } from "react";
import { api, type Form, type Item } from "./service";
import { analyze } from "../services/api";
import type { Project } from "../types/project";
import {
  gmail,
  address,
  eligible,
  testText,
  testSubject,
  sendMail,
  type Session,
  type Mail,
} from "./gmailAutomation";
import { plain, type Part } from "./gmailText";
import { normalizeMessage, routeMessage } from "./intake";
import { AutoDraft } from "./AutoDraft";

export type Candidate = Mail & { project: Project; form: Form; test: boolean };
type History = {
  historyId: string;
  nextPageToken?: string;
  history?: {
    messagesAdded?: { message: { id: string; labelIds: string[] } }[];
  }[];
};
export type AccountContext = {
  guest: boolean;
  projects: Item[];
  open: (id: string) => Promise<void>;
};
type Props = AccountContext & {
  session: Session;
  enableSend: () => Promise<Session>;
  selected?: {
    id: string;
    text: string;
    headers: NonNullable<Part["headers"]>;
  };
};
export function AutoInbox({
  session,
  enableSend,
  selected,
  guest,
  projects,
  open,
}: Props) {
  const [running, toggle] = useState(false);
  const [confirmTest, setConfirmTest] = useState(false);
  const [status, report] = useState("");
  const [error, warn] = useState("");
  const [working, wait] = useState(false);
  const [requests, set] = useState<Candidate[]>([]);
  const seen = useRef(new Set<string>());
  const cursor = useRef("");
  const generation = useRef(0);
  const grant = useRef<Session | null>(null);
  const checking = useRef(false);
  useEffect(
    () => () => {
      generation.current++;
      grant.current?.controller.abort();
    },
    [],
  );
  async function sending() {
    if (!grant.current || grant.current.until <= Date.now())
      grant.current = await enableSend();
    const from = address((await gmail(grant.current, "profile")).emailAddress);
    const inbox = address((await gmail(session, "profile")).emailAddress);
    if (from !== inbox) {
      grant.current = null;
      throw Error("Choose the connected Gmail account to send.");
    }
    return { session: grant.current, from };
  }
  async function inspect(id: string, run: number, testAddress = "") {
    const valid = () =>
      !session.controller.signal.aborted &&
      (testAddress !== "" || run === generation.current);
    if (!valid() || seen.current.has(id)) return;
    const msg: { labelIds: string[]; payload: Part } = await gmail(
      session,
      "messages/" + encodeURIComponent(id) + "?format=full",
    );
    if (!valid()) return;
    if (
      !testAddress &&
      (!msg.labelIds.includes("INBOX") ||
        msg.labelIds.some((l) =>
          ["SPAM", "TRASH", "DRAFT", "SENT"].includes(l),
        ))
    )
      return;
    const headers = msg.payload.headers || [];
    const text = normalizeMessage(plain(msg.payload));
    const subject =
      headers.find((h) => h.name.toLowerCase() === "subject")?.value ||
      "Project request";
    if (
      !text ||
      text.length > 5000 ||
      (!testAddress && /^BriefReady (judge test|questionnaire)/i.test(subject))
    )
      return;
    const sender = eligible(headers, text);
    if (
      !sender ||
      (testAddress && (sender !== testAddress || subject !== testSubject))
    )
      return;
    if (!testAddress) {
      const route = routeMessage(sender, text, projects);
      if (
        ["Duplicate", "Likely unrelated", "Possible update"].includes(
          route.kind,
        )
      )
        return;
    }
    return classify(id, sender, subject, text, valid, !!testAddress);
  }
  async function classify(
    id: string,
    sender: string,
    subject: string,
    reviewed: string,
    valid: () => boolean,
    test: boolean,
  ) {
    // Gmail wraps plain text mid-sentence. Keep paragraph boundaries and
    // use the same source for quote verification, analysis and the form.
    const text = normalizeMessage(reviewed).replace(
      /([^\n])\n(?=[^\n])/g,
      "$1 ",
    );
    const intent = await api<{ new: boolean }>("intake-check", {
      text,
      consent: true,
    });
    if (!intent.new || !valid()) return;
    const project = await analyze(text);
    if (!valid()) return;
    const { form } = await api<{ form: Form }>("generate-questions", {
      consent: true,
      source: text,
      client: sender.split("@")[0].slice(0, 80),
    });
    if (!valid()) return;
    set((rows) =>
      rows.some((row) => row.id === id)
        ? rows
        : [{ id, sender, subject, text, form, project, test }, ...rows],
    );
    return true;
  }
  async function reviewSelected() {
    if (!selected || working || selected.text.length > 5000) return;
    const { id, headers, text } = selected;
    wait(true);
    warn("");
    report("Checking the reviewed email for a new project request…");
    try {
      const sender = eligible(headers, text);
      if (!sender)
        throw Error(
          "This looks like a reply, mailing list or automated email. Use reviewed text for manual analysis.",
        );
      const subject =
        headers.find((h) => h.name.toLowerCase() === "subject")?.value ||
        "Project request";
      const found = await classify(
        id,
        sender,
        subject,
        text,
        () => !session.controller.signal.aborted,
        false,
      );
      report(
        found
          ? "New project request detected. Review the requirements and questionnaire below."
          : "No clear new project request detected. You can still use the reviewed text for manual analysis.",
      );
    } catch (e) {
      report("");
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function poll() {
    if (!cursor.current || checking.current) return;
    checking.current = true;
    const run = generation.current;
    let failures = 0,
      checked = 0,
      detected = 0;
    try {
      let token: string | undefined;
      do {
        const params = new URLSearchParams({
          historyTypes: "messageAdded",
          startHistoryId: cursor.current,
          maxResults: "100",
          labelId: "INBOX",
        });
        if (token) params.set("pageToken", token);
        const batch: History = await gmail(session, "history?" + params);
        for (const event of batch.history || [])
          for (const { message } of event.messagesAdded || []) {
            if (run !== generation.current) return;
            if (seen.current.has(message.id)) continue;
            try {
              checked++;
              if (await inspect(message.id, run)) detected++;
            } catch {
              failures++;
            }
            if (run !== generation.current) return;
            seen.current.add(message.id);
          }
        if (run !== generation.current) return;
        token = batch.nextPageToken;
        if (!token) cursor.current = batch.historyId;
      } while (token);
      report(
        "Checked Gmail at " +
          new Date().toLocaleTimeString() +
          ". New messages: " +
          checked +
          ". Project requests: " +
          detected +
          ".",
      );
      if (failures)
        warn(
          failures +
            " message(s) could not be checked. Use Search messages to review them.",
        );
    } catch {
      if (run === generation.current) {
        cursor.current = "";
        toggle(false);
        warn(
          "Gmail checks stopped. Start again and review missed mail using Search messages.",
        );
      }
    } finally {
      checking.current = false;
    }
  }
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => void poll(), 30000);
    return () => clearInterval(timer);
  }, [running, projects]);
  async function start(test: boolean) {
    if (
      working ||
      (!test &&
        !confirm(
          "Check all new inbox mail while this panel stays open? Plain text from eligible messages goes to Groq or Cloudflare for classification. Only likely new requests go on to requirements analysis. Continue only with permission.",
        ))
    )
      return;
    wait(true);
    warn("");
    report("");
    try {
      if (test) {
        const auth = await sending();
        const id = await sendMail(
          auth.session,
          auth.from,
          auth.from,
          testSubject,
          testText,
        );
        report("Test sent to your Gmail. Analysing the fictional request…");
        const ok = await inspect(id, generation.current, auth.from);
        report(
          ok
            ? "Test request detected. Review the draft below."
            : "The test did not qualify. Search Gmail for BriefReady judge test.",
        );
      } else {
        const profile = await gmail(session, "profile");
        if (!profile.historyId)
          throw Error("Gmail did not return an inbox checkpoint.");
        cursor.current = profile.historyId;
        generation.current++;
        toggle(true);
        report("Watching new mail. Older messages stay out of this check.");
      }
    } catch (e) {
      warn((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel">
      {selected && !requests.some((r) => r.id === selected.id) && (
        <div>
          <p>
            Only the reviewed text goes to Groq or Cloudflare for analysis. This
            will not send email or start inbox monitoring.
          </p>
          <button
            type="button"
            disabled={working || selected.text.length > 5000}
            onClick={reviewSelected}
          >
            Run AI on reviewed email
          </button>
        </div>
      )}
      <h3>
        {running
          ? "Gmail AI Agent is watching new mail"
          : "Automatic Gmail intake"}
      </h3>
      <p>
        Optional. Checks new inbox mail every 30 seconds while this panel is
        open. Plain text only, up to 5,000 characters. Skips attachments,
        replies and identifiable promotions. AI can miss requests. Approve the
        form and sending separately before a client is emailed.
      </p>
      <div className="actions">
        {confirmTest ? (
          <div role="group" aria-label="Confirm Gmail test">
            <p>
              Send a fictional request to your own Gmail and let the configured
              AI providers analyse that test message? This does not enable
              automatic inbox checks.
            </p>
            <button
              type="button"
              disabled={working}
              onClick={() => {
                setConfirmTest(false);
                void start(true);
              }}
            >
              Confirm and send test email
            </button>
            <button type="button" onClick={() => setConfirmTest(false)}>
              Cancel test
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={working}
            onClick={() => setConfirmTest(true)}
          >
            Send test email to myself
          </button>
        )}
        {running ? (
          <>
            <button
              type="button"
              onClick={() => {
                cursor.current = "";
                generation.current++;
                toggle(false);
                report("Automatic checks stopped.");
              }}
            >
              Stop checking Gmail
            </button>
            <button type="button" onClick={() => void poll()}>
              Check now
            </button>
          </>
        ) : (
          <button type="button" disabled={working} onClick={() => start(false)}>
            Enable automatic intake
          </button>
        )}
      </div>
      <details>
        <summary>Preview test email</summary>
        <p>{testSubject}</p>
        <p>{testText}</p>
      </details>
      {working && !status && (
        <p role="status">Connecting to Gmail or analysing your request…</p>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
      {requests.map((row) => (
        <AutoDraft
          key={row.id}
          row={row}
          guest={guest || row.test}
          sending={sending}
          open={open}
        />
      ))}
    </section>
  );
}
