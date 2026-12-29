import { createRoot } from "react-dom/client";
import Entry from "./pages/Entry";
import "./index.css";
import { initializeTheme } from "./components/layout/Navbar";
import Portal from "./discovery/Portal";
import "./discovery/hub.css";
import "./discovery/product.css";
import "./theme.css";
initializeTheme();
const guest = new URLSearchParams(location.hash.slice(1)).get("guest");
const token = new URLSearchParams(location.hash.slice(1)).get("invite");
createRoot(document.getElementById("root")!).render(
  guest ? (
    <Portal guest token={guest} />
  ) : token ? (
    <Portal token={token} />
  ) : (
    <Entry />
  ),
);
