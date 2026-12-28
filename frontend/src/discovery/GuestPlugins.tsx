import { useState } from "react";
import { Plus, ImagePlus } from "lucide-react";
import { Channels } from "./Channels";
import { ChatUpload, joinChat } from "./ChatUpload";
import { api } from "./service";
import { useProject } from "../store/projectStore";
export default function GuestPlugins() {
  const [page, go] = useState(
    location.hash === "#guest-inbox" ? "Conversation Inbox" : "",
  );
  const [filter, pick] = useState("All");
  const [notice, say] = useState("");
  const [error, warn] = useState("");
  const busy = useProject((s) => s.busy);
  function navigate(target: string) {
    warn("");
    say("");
    go(target);
    if (location.hash === "#guest-inbox")
      history.replaceState(null, "", location.pathname + location.search);
  }
  function add(text: string) {
    try {
      const state = useProject.getState();
      if (state.busy || state.project)
        throw Error("Finish the current request first.");
      const combined = joinChat(state.text, text);
      if (state.server && combined.length > state.server.limit)
        throw Error("Choose fewer messages to fit the request limit.");
      useProject.setState({ text: combined, error: undefined });
      navigate("");
      say("Added to your request. Review it before choosing Analyze request.");
      document.querySelector<HTMLTextAreaElement>("#request")?.focus();
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <section
      className="guestPlugins hub"
      aria-label="Guest communication plugins"
    >
      <div className="actions">
        <button disabled={!!busy} onClick={() => navigate("Integrations")}>
          <Plus />
          Add plugin
        </button>
        <button disabled={!!busy} onClick={() => navigate("Message review")}>
          <ImagePlus />
          Upload chat
        </button>
        {page && <button onClick={() => navigate("")}>Close plugins</button>}
      </div>
      {page === "Message review" ? (
        <div className="panel">
          <h2>Import a conversation</h2>
          <p>
            Paste text into Client request or choose a Gmail, WhatsApp,
            Instagram or other chat export.
          </p>
          <ChatUpload append={add} />
        </div>
      ) : (
        page && (
          <>
            <p>
              Guest access is temporary and shared by tabs in this browser.
              Connecting redirects to the provider and may clear unsaved text.
              Use chat uploads for personal WhatsApp.
            </p>
            <button
              onClick={async () => {
                try {
                  await api("guest-end", { action: "end" });
                  navigate("");
                  say(
                    "Guest inbox cleared. Remove any app permissions in the provider account too.",
                  );
                } catch (e) {
                  warn((e as Error).message);
                }
              }}
            >
              Clear guest inbox
            </button>
            <Channels
              key={page + filter}
              manage={page === "Integrations"}
              historyDays={1}
              projects={[]}
              guest={add}
              initialFilter={filter}
              navigate={navigate}
              openInbox={(channel) => {
                pick(channel);
                navigate("Conversation Inbox");
              }}
              onProject={async () => {}}
            />
          </>
        )
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
