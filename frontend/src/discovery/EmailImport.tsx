import { useState } from "react";
import { Mail } from "lucide-react";

export function EmailImport({ append }: { append: (text: string) => void }) {
  const [body, edit] = useState("");
  const [pending, wait] = useState(false);
  const [error, warn] = useState("");
  async function read(file: File) {
    warn("");
    if (
      !/\.eml$/i.test(file.name) ||
      !file.size ||
      file.size > 5 * 1024 * 1024
    ) {
      warn(
        "Choose a non-empty .eml file up to 5 MB, or paste the message below.",
      );
      return;
    }
    wait(true);
    try {
      const { default: PostalMime } = await import("postal-mime");
      const email = await PostalMime.parse(await file.arrayBuffer(), {
        forceRfc822Attachments: true,
        maxNestingDepth: 24,
        maxHeadersSize: 65536,
      });
      if (!email.text?.trim() || !email.headers.length) throw Error();
      // Treat all message content as untrusted text. Never render HTML or attachments.
      edit(email.text.trim());
    } catch {
      warn(
        "Could not extract message text. Copy the email text and paste it below.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel chatUpload" aria-label="Import a single email">
      <h2>
        <Mail /> Import an email
      </h2>
      <p>
        No mailbox access needed. In Gmail on a computer, open the message and
        choose More (⋮) → Download message. On a phone, copy and paste the email
        text below.
      </p>
      <label>
        Choose a downloaded email (.eml)
        <input
          type="file"
          accept=".eml,message/rfc822"
          disabled={pending || !!body.trim()}
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (file) void read(file);
          }}
        />
      </label>
      {pending && <p role="status">Reading email on this device…</p>}
      {error && <p role="alert">{error}</p>}
      <label>
        Paste or review email text
        <textarea
          rows={body ? 6 : 2}
          value={body}
          disabled={pending}
          placeholder="Paste the client’s request here…"
          onChange={(e) => {
            warn("");
            edit(e.target.value);
          }}
        />
      </label>
      <small>
        The file stays on this device. Remove private details and quoted
        replies. AI analysis sends the request text to Groq or Cloudflare.
      </small>
      {!!body && (
        <>
          <p>
            {body.length} / 5,000 characters
            {body.length > 5000 ? " · Shorten the text to continue." : ""}
          </p>
          <div className="actions">
            <button
              type="button"
              disabled={!body.trim() || body.length > 5000}
              onClick={() => append(body.trim())}
            >
              Use reviewed email
            </button>
            <button
              type="button"
              onClick={() => {
                edit("");
                warn("");
              }}
            >
              Clear email
            </button>
          </div>
        </>
      )}
    </section>
  );
}
