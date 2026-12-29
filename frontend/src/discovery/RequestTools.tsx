import { useEffect, useRef } from "react";
import { Plus, ImagePlus, Plug, Mail, Webhook } from "lucide-react";
export type RequestMenu = "add" | "plugins" | "images" | "";
export function RequestTools({
  menu,
  setMenu,
  navigate,
  disabled,
}: {
  menu: RequestMenu;
  setMenu: (menu: RequestMenu) => void;
  navigate: (page: "Gmail" | "Webhook") => void;
  disabled: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  useEffect(() => {
    popup.current?.querySelector("button")?.focus();
  }, [menu]);
  return (
    <div
      className="addTools"
      onKeyDown={(e) => {
        if (e.key === "Escape" && menu) {
          setMenu("");
          trigger.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget) && menu !== "images")
          setMenu("");
      }}
    >
      <button
        type="button"
        ref={trigger}
        aria-label="Add"
        disabled={disabled}
        aria-expanded={!!menu}
        onClick={() => setMenu(menu ? "" : "add")}
      >
        <Plus />
      </button>
      {menu === "add" && (
        <div ref={popup} className="requestMenu">
          <button type="button" onClick={() => setMenu("plugins")}>
            <Plug />
            Plugins
          </button>
          <button type="button" onClick={() => setMenu("images")}>
            <ImagePlus />
            Images
          </button>
        </div>
      )}
      {menu === "plugins" && (
        <div ref={popup} className="requestMenu">
          <button type="button" onClick={() => navigate("Gmail")}>
            <Mail />
            Gmail Connection
          </button>
          <button type="button" onClick={() => navigate("Webhook")}>
            <Webhook />
            Webhook
          </button>
        </div>
      )}
    </div>
  );
}
