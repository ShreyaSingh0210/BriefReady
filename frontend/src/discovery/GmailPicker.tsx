import { useEffect, useState, useRef } from "react";
import { Mail } from "lucide-react";

// Browser OAuth public identifier only. Never put a client secret in the bundle.
const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
// The public judging window ends independently of the scheduled Google Console change.
const cutoff =
  clientId ===
  "637751142270-81vf7k80surhcgju1jpd3q137ogucnk1.apps.googleusercontent.com"
    ? Date.parse("2027-01-01T18:56:00Z")
    : Infinity;
const ended = () => Date.now() >= cutoff;
export const gmailAvailable = Boolean(clientId);
const scope = "https://www.googleapis.com/auth/gmail.readonly";
type Grant = { access_token?: string; scope?: string; expires_in?: number };
type Identity = {
  accounts: {
    oauth2: {
      initTokenClient: (options: {
        client_id: string;
        scope: string;
        prompt: string;
        include_granted_scopes: boolean;
        callback: (grant: Grant) => void;
        error_callback: () => void;
      }) => { requestAccessToken: () => void };
    };
  };
};
function google() {
  return (window as Window & { google?: Identity }).google?.accounts.oauth2;
}
type Part = {
  mimeType: string;
  filename?: string;
  body?: { data?: string };
  parts?: Part[];
  headers?: { name: string; value: string }[];
};
function plain(p: Part): string {
  if (p.filename || p.mimeType.startsWith("message/")) return "";
  if (p.mimeType === "text/plain" && p.body?.data) {
    const bin = atob(p.body.data.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder()
      .decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
      .trim();
  }
  return p.parts?.map(plain).filter(Boolean).join("\n") || "";
}
type Row = { id: string; label: string };
export function GmailPicker({ append }: { append: (text: string) => void }) {
  const [closed, setClosed] = useState(ended);
  const [ready, setReady] = useState(!!google()),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [connected, setConnected] = useState(false),
    [query, search] = useState(""),
    [rows, list] = useState<Row[]>([]),
    [chosen, select] = useState<string[]>([]),
    [text, edit] = useState(""),
    [searched, done] = useState(false);
  const session = useRef({
    token: "",
    until: 0,
    controller: new AbortController(),
  });
  useEffect(() => {
    function purge() {
      session.current.controller.abort();
      session.current.token = "";
    }
    function leave() {
      purge();
      setConnected(false);
      list([]);
      select([]);
      edit("");
      search("");
      done(false);
      wait(false);
    }
    window.addEventListener("pagehide", leave);
    const timer = setInterval(() => {
      if (ended()) {
        leave();
        setClosed(true);
        clearInterval(timer);
        return;
      }
      if (session.current.token && Date.now() >= session.current.until) {
        leave();
        warn("Gmail access expired. Connect again.");
      }
    }, 1000);
    return () => {
      purge();
      clearInterval(timer);
      window.removeEventListener("pagehide", leave);
    };
  }, []);
  function prepare() {
    if (google()) {
      setReady(true);
      return;
    }
    warn("");
    wait(true);
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      wait(false);
      setReady(!!google());
      if (!google()) warn("Google sign-in was blocked. Try another browser.");
    };
    script.onerror = () => {
      wait(false);
      warn(
        "Could not load Google sign-in. Check your connection and try again.",
      );
    };
    document.head.append(script);
  }
  function connect() {
    if (ended()) return setClosed(true);
    const api = google();
    if (!api) {
      prepare();
      return;
    }
    warn("");
    wait(true);
    session.current = {
      token: "",
      until: 0,
      controller: new AbortController(),
    };
    const current = session.current;
    function failed() {
      if (!current.controller.signal.aborted) {
        wait(false);
        warn(
          "Gmail access was not granted. Allow pop-ups and check that Google permits this account.",
        );
      }
    }
    try {
      api
        .initTokenClient({
          client_id: clientId,
          scope,
          prompt: "select_account",
          include_granted_scopes: false,
          error_callback: failed,
          callback: (g) => {
            if (current.controller.signal.aborted || ended()) return;
            if (
              !g.access_token ||
              !g.scope?.split(" ").includes(scope) ||
              !Number(g.expires_in)
            )
              return failed();
            current.token = g.access_token;
            current.until =
              Date.now() + Math.min(1800, Number(g.expires_in)) * 1000;
            wait(false);
            setConnected(true);
          },
        })
        .requestAccessToken();
    } catch {
      failed();
    }
  }
  async function load(full: boolean) {
    const current = session.current;
    async function get(path: string) {
      if (ended() || !current.token || current.until <= Date.now())
        throw Error("Connect Gmail again.");
      const res = await fetch(
        "https://gmail.googleapis.com/gmail/v1/users/me/messages" + path,
        {
          headers: { Authorization: "Bearer " + current.token },
          signal: current.controller.signal,
          cache: "no-store",
          redirect: "error",
        },
      );
      if (!res.ok)
        throw Error(
          "Gmail could not load your selection. Check permissions or reconnect.",
        );
      return res.json();
    }
    wait(true);
    warn("");
    edit("");
    try {
      if (full) {
        const bodies: string[] = [];
        for (const id of chosen) {
          const msg = await get("/" + encodeURIComponent(id) + "?format=full");
          const body = plain(msg.payload);
          if (!body)
            throw Error(
              "A selected message has no plain text. Select another or paste the message.",
            );
          bodies.push(body);
        }
        if (!current.controller.signal.aborted) edit(bodies.join("\n\n"));
      } else {
        list([]);
        select([]);
        done(false);
        const result = await get(
          "?maxResults=10&q=" + encodeURIComponent(query.trim() || "in:inbox"),
        );
        const items = await Promise.all(
          (result.messages || []).map(async ({ id }: { id: string }) => {
            const msg = await get(
              "/" +
                encodeURIComponent(id) +
                "?format=metadata&metadataHeaders=Subject&metadataHeaders=From&fields=payload(headers)",
            );
            const header = (key: string) =>
              (msg.payload as Part).headers?.find(
                (h) => h.name.toLowerCase() === key,
              )?.value;
            return {
              id,
              label:
                (header("subject") || "(No subject)") +
                " · " +
                (header("from") || "Unknown sender"),
            };
          }),
        );
        if (!current.controller.signal.aborted) {
          list(items);
          done(true);
        }
      }
    } catch (e) {
      if (!current.controller.signal.aborted)
        warn(
          e instanceof TypeError
            ? "Could not reach Gmail. Try again."
            : (e as Error).message,
        );
    } finally {
      if (!current.controller.signal.aborted) wait(false);
    }
  }
  if (closed)
    return (
      <section className="panel">
        <h2>Gmail</h2>
        <p>
          The temporary Gmail connection window has ended. You can still paste
          selected email text into your request or upload a screenshot.
        </p>
      </section>
    );
  return (
    <section className="panel gmailPicker">
      <h2>
        <Mail /> Connect a Gmail inbox
      </h2>
      {!connected ? (
        <>
          <p>
            Google has not verified BriefReady. If Google shows a warning,
            choose Back to safety and use Import an email above.
          </p>
          <p>
            BriefReady requests read-only access to your mailbox. Search results
            show senders and subjects. Only selected emails open for review. No
            sending or automatic analysis. If you choose AI analysis, reviewed
            request text goes to Groq or Cloudflare.{" "}
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer">
              Privacy policy
            </a>
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={ready ? connect : prepare}
          >
            {ready ? "Choose Google account" : "Connect Gmail"}
          </button>
        </>
      ) : (
        <>
          <p>
            Connected in this tab for up to 30 minutes. Leaving this panel
            clears the connection.
          </p>
          <button
            type="button"
            onClick={() => {
              session.current.controller.abort();
              session.current.token = "";
              setConnected(false);
              list([]);
              select([]);
              edit("");
              search("");
              done(false);
              wait(false);
              warn("");
            }}
          >
            Disconnect Gmail
          </button>
          <label>
            Search Gmail
            <input
              value={query}
              placeholder="from:client@example.com"
              onChange={(e) => search(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!busy) void load(false);
                }
              }}
            />
          </label>
          <button type="button" disabled={busy} onClick={() => load(false)}>
            Search messages
          </button>
          {searched && (
            <p>
              {rows.length
                ? "Showing up to 10 matches. Narrow your search to find older messages."
                : "No matching messages."}
            </p>
          )}
          {rows.map((row) => (
            <label key={row.id} style={{ overflowWrap: "anywhere" }}>
              <input
                type="checkbox"
                disabled={busy}
                checked={chosen.includes(row.id)}
                onChange={(e) => {
                  edit("");
                  select(
                    e.target.checked
                      ? [...chosen, row.id]
                      : chosen.filter((id) => id !== row.id),
                  );
                }}
              />
              {row.label}
            </label>
          ))}
          {!!chosen.length && (
            <button type="button" disabled={busy} onClick={() => load(true)}>
              Review selected emails
            </button>
          )}
          {!!chosen.length && !!text && (
            <>
              <label>
                Review and remove private details
                <textarea value={text} onChange={(e) => edit(e.target.value)} />
              </label>
              <p>
                {text.length} / 5,000 characters. Only plain text is included.
                Review the request before sending it for AI analysis.
              </p>
              <button
                type="button"
                disabled={busy || !text.trim() || text.length > 5000}
                onClick={() => append(text.trim())}
              >
                Use reviewed text
              </button>
            </>
          )}
        </>
      )}
      {busy && <p role="status">Waiting for Google…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
