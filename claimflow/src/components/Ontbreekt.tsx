import { useEffect, useMemo, useState } from "react";
import { Link, matchPath, useLocation } from "react-router-dom";
import type { Claim } from "../lib/types";
import { useStore } from "../state/Store";
import { geenBedrag, isOpen, titelVan } from "../lib/claims";
import { useBonLijst } from "./Bonnen";
import { Icon } from "./Icon";

/** What is still missing on a claim, in the words the work planner uses. */
export function ontbreekt(c: Claim, metBon?: Set<string>): string[] {
  const uit: string[] = [];
  if (!(c.leverancier || "").trim()) uit.push("Leverancier");
  if (!(c.inkoopnummer || "").trim()) uit.push("Inkoopnummer");
  if (geenBedrag(c)) uit.push("Bedrag");
  if (!c.datum) uit.push("Datum");
  if (!(c.frame || "").trim()) uit.push("Framenummer");
  if (!(c.storing || "").trim()) uit.push("Storing");
  if (metBon && metBon.size && !metBon.has(c.id)) uit.push("Bon");
  return uit;
}

const gezien = (k: string) => { try { return sessionStorage.getItem(k) === "1"; } catch { return false; } };
const markeer = (k: string) => { try { sessionStorage.setItem(k, "1"); } catch { /* no storage */ } };

/** Pop-up reminders for missing details: on a claim page for that claim, and once per session on Home as a summary. */
export function OntbreektPop() {
  const { actief, magBewerken } = useStore();
  const loc = useLocation();
  const bonnen = useBonLijst();
  const [weg, setWeg] = useState<string | null>(null);
  const claimId = matchPath("/claims/:id", loc.pathname)?.params.id;
  const open = useMemo(() => actief.filter((c) => isOpen(c) && !c.uitbesteed).map((c) => ({ c, mist: ontbreekt(c, bonnen) })).filter((x) => x.mist.length), [actief, bonnen]);

  let sleutel = "", inhoud: JSX.Element | null = null;
  if (claimId) {
    const c = actief.find((x) => x.id === claimId);
    const mist = c ? ontbreekt(c, bonnen) : [];
    sleutel = `cf-mist-${claimId}-${mist.join(",")}`;
    if (c && mist.length) inhoud = (
      <>
        <span className="om-ic" aria-hidden="true"><Icon naam="waarschuwing" maat={20} /></span>
        <div className="om-t"><b>Nog niet compleet</b><small>Bij deze claim ontbreekt:</small>
          <div className="om-chips">{mist.map((m) => <span key={m}>{m}</span>)}</div></div>
        <div className="om-k">
          {magBewerken && (mist.length === 1 && mist[0] === "Bon"
            ? <button type="button" className="om-hoofd" onClick={() => { setWeg(sleutel); markeer(sleutel); document.querySelector(".bonnen")?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>Bon koppelen</button>
            : <Link to={`/claims/${c.id}/bewerken`} className="om-hoofd" onClick={() => markeer(sleutel)}>Nu aanvullen</Link>)}
          <button type="button" className="om-later" onClick={() => { setWeg(sleutel); markeer(sleutel); }}>Later</button>
        </div>
      </>
    );
  } else if (loc.pathname === "/" && open.length) {
    sleutel = `cf-mist-home-${open.length}`;
    inhoud = (
      <>
        <span className="om-ic" aria-hidden="true"><Icon naam="waarschuwing" maat={20} /></span>
        <div className="om-t"><b>{open.length} {open.length === 1 ? "claim mist" : "claims missen"} nog gegevens</b>
          <ul>{open.slice(0, 3).map(({ c, mist }) => <li key={c.id}><Link to={`/claims/${c.id}`} onClick={() => markeer(sleutel)}><span>{titelVan(c)}</span><em>{mist.slice(0, 3).join(", ")}{mist.length > 3 ? " …" : ""}</em></Link></li>)}</ul>
          {open.length > 3 && <small>en nog {open.length - 3} {open.length - 3 === 1 ? "andere" : "andere"}</small>}</div>
        <div className="om-k">
          <Link to={`/claims/${open[0].c.id}`} className="om-hoofd" onClick={() => markeer(sleutel)}>Bekijk eerste</Link>
          <button type="button" className="om-later" onClick={() => { setWeg(sleutel); markeer(sleutel); }}>Later</button>
        </div>
      </>
    );
  }
  // show a little after the page appears, so it doesn't fight the page transition
  const [klaar, setKlaar] = useState(false);
  useEffect(() => { setKlaar(false); const t = window.setTimeout(() => setKlaar(true), 900); return () => window.clearTimeout(t); }, [loc.pathname]);
  if (!inhoud || !klaar || weg === sleutel || gezien(sleutel)) return null;
  return <div className="ontbreekt-pop" role="status" aria-live="polite">{inhoud}</div>;
}
