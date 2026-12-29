import { useState } from "react";
import RequestInput from "../components/request/RequestInput";
import { RequestTools, type RequestMenu } from "./RequestTools";
import { Channels } from "./Channels";
import { ChatUpload, joinChat } from "./ChatUpload";
import { api } from "./service";
import { useProject } from "../store/projectStore";
export default function GuestPlugins() {
  const [page, go] = useState(location.hash === "#guest-inbox" ? "Select" : "");
  const [menu, setMenu] = useState<RequestMenu>("");
  const [provider, setProvider] = useState<"gmail" | "webhook">("gmail");
  const [filter, pick] = useState("All");
  const [notice, say] = useState("");
  const [error, warn] = useState("");
  const busy = useProject((s) => s.busy);
  function navigate(target: string) {
    warn("");
    say("");
    setMenu("");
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
      <div
        hidden={!!page}
        onKeyDown={(e) => {
          if (e.key === "Escape") setMenu("");
        }}
      >
        <h1>New Project</h1>
        <RequestInput
          tools={
            <RequestTools
              menu={menu}
              setMenu={setMenu}
              disabled={!!busy}
              navigate={(target) => {
                setProvider(target === "Webhook" ? "webhook" : "gmail");
                pick("All");
                navigate("Integrations");
              }}
            />
          }
        />
        {menu === "images" && <ChatUpload append={add} />}
      </div>
      {page && (
        <>
          <button onClick={() => navigate("")}>Back to New Project</button>
          <p>
            Guest access is temporary and shared by tabs in this browser.
            Connecting redirects to the provider and may clear unsaved text.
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
            provider={provider}
            manage={page === "Integrations"}
            historyDays={1}
            projects={[]}
            guest={add}
            initialFilter={filter}
            navigate={navigate}
            openInbox={(channel) => {
              pick(channel);
              navigate("Select");
            }}
            onProject={async () => {}}
          />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
