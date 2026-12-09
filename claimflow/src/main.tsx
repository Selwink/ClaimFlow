import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { registreer } from "./lib/push";
import { leesKleur, startWeergave, zetKleur } from "./lib/kleur";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./styles/pages.css";
import "./styles/beweging.css";
import "./styles/modern.css";
import "./styles/layout-c.css";
import "./styles/thema-eco.css";
import "./styles/thema-medi.css";
import "./styles/thema-prime.css";
import "./styles/huis.css";
import "./styles/premium.css";
import "./styles/alles.css";
import "./styles/splash2.css";
import "./styles/login-home.css";
import "./styles/stijl3d.css";
import "./styles/stijl-g.css";
import "./styles/stijl-m.css";
import "./styles/retour-app.css";

document.documentElement.dataset.premium = "1";
// achtergrond van de hele app: lichtrood (standaard) of pastel
// opstartscherm: lichtrood zoals Home (standaard) of donker
try { document.documentElement.dataset.splashStijl = localStorage.getItem("claimflow-splash") === "donker" ? "donker" : "rood"; } catch { document.documentElement.dataset.splashStijl = "rood"; }
try { document.documentElement.dataset.stijl = localStorage.getItem("claimflow-stijl") === "pastel" ? "pastel" : "rood"; } catch { document.documentElement.dataset.stijl = "rood"; }
// G · Medipoint-websitestijl: standaard aan (uit te zetten met localStorage claimflow-g = "uit")
try {
  if (localStorage.getItem("claimflow-g") !== "uit") {
    document.documentElement.dataset.gstijl = "1";
  }
} catch { /* geen opslag */ }
// M · moderne stijl (voorbeeld: alleen aan met localStorage claimflow-modern = "aan")
try {
  const m = localStorage.getItem("claimflow-modern");
  if (m === "aan" || m === "donker" || m === "zacht" || m === "strak") {
    document.documentElement.dataset.mstijl = m === "aan" ? "1" : m;
    const l = document.createElement("link"); l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap";
    document.head.appendChild(l);
  }
} catch { /* geen opslag */ }
// premium 3D-stijl (voorbeeld: alleen aan met localStorage claimflow-3d = "aan")
try { if (localStorage.getItem("claimflow-3d") === "aan") document.documentElement.dataset.d3stijl = "1"; } catch { /* geen opslag */ }
// 3D: cards on every page tilt slightly toward the mouse
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let actief: HTMLElement | null = null;
  const los = () => { if (!actief) return; actief.classList.remove("kantel3d"); actief.style.removeProperty("--rx"); actief.style.removeProperty("--ry"); actief = null; };
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const k = (e.target as Element | null)?.closest?.<HTMLElement>(".kaart,.levkaart,.rp-kaart,.cl-flow,.bord-kaart,.lg4-scan,.lg4-opties .nc-kaart");
    if (k !== actief) los();
    if (!k || k.closest(".mh")) return;
    const r = k.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    const sterk = Math.max(1.5, Math.min(6, 1400 / Math.max(r.width, 1)));
    actief = k; k.classList.add("kantel3d"); k.style.setProperty("--rx", `${(-y * sterk).toFixed(2)}deg`); k.style.setProperty("--ry", `${(x * sterk).toFixed(2)}deg`);
  }, { passive: true });
  document.addEventListener("pointerleave", los);
}
zetKleur(leesKleur());
startWeergave();

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);

// Service worker for phone notifications (does not cache pages).
if (location.protocol === "https:") window.addEventListener("load", () => void registreer());
