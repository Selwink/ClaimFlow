import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, matchPath, useLocation, useNavigate } from "react-router-dom";
import { useStore } from "../state/Store";
import { vraagFlow, type Antwoord } from "../lib/assistent";
import { indienMist } from "../lib/indienen";
import { wachtOpVam } from "../lib/vam";
import { werkbak } from "../lib/werkbak";
import { overTermijn, statusVan, titelVan } from "../lib/claims";
import { leesProfiel } from "../lib/profiel";
import { Icon } from "./Icon";

/** A suggestion Flow gives by itself on the page you are on. */
interface Tip { sleutel: string; tekst: React.ReactNode; knop?: { label: string; naar?: string; vraag?: string } }
/** One chat answer: the register answer plus buttons that take you somewhere. */
interface Bericht { van: "ik" | "flow"; tekst: string; antwoord?: Antwoord & { naar?: Array<{ label: string; pad: string }> } }

const SNEL = ["Wat moet ik vandaag doen?", "Welke claims zijn te laat?", "Print een formulier", "Hoeveel hebben we deze maand teruggehaald?"];
const dagenSinds = (iso?: string) => (iso ? Math.floor((Date.now() - new Date(`${iso}T12:00:00`).getTime()) / 864e5) : null);
const gezien = (k: string) => { try { return sessionStorage.getItem(`flow-tip-${k}`) === "1"; } catch { return false; } };
const zetGezien = (k: string) => { try { sessionStorage.setItem(`flow-tip-${k}`, "1"); } catch { /* geen opslag */ } };

/** Questions about moving around the app; everything else goes to the register answers. */
function vraagMaatje(v: string, ...rest: Parameters<typeof vraagFlow>): NonNullable<Bericht["antwoord"]> {
  const s = v.toLowerCase();
  const frame = s.match(/frame\D{0,12}(\d{4,})/);
  if (frame) return { tekst: `Ik zoek alles op wat er ooit op frame ${frame[1]} is gebeurd.`, naar: [{ label: `Open frame ${frame[1]}`, pad: `/frame/${frame[1]}` }] };
  if (/keuring|nen ?3140/.test(s)) return { tekst: "Het keuringsformulier voor bedden staat bij Formulieren. Kies het aantal vellen en tik op Printen.", naar: [{ label: "Keuring bedden", pad: "/formulieren/keuring" }] };
  if (/formulier|print|bestel|garantie ?formulier|reparatie/.test(s)) return { tekst: "Bij Formulieren kun je het garantie- en bestelformulier en het keuringsformulier printen.", naar: [{ label: "Garantie- & bestelformulier", pad: "/formulieren" }, { label: "Keuring bedden", pad: "/formulieren/keuring" }] };
  if (/nieuwe claim|claim (aan)?maken|bon|foto/.test(s)) return { tekst: "Maak een foto van de bon, dan vul ik leverancier, frame en storing voor je in.", naar: [{ label: "Nieuwe claim", pad: "/nieuw" }] };
  if (/vam|wacht/.test(s) && !/te laat/.test(s)) {
    const w = rest[1].filter(wachtOpVam);
    return { tekst: w.length ? `Er ${w.length === 1 ? "wacht één claim" : `wachten ${w.length} claims`} op een besluit van VAM.` : "Er wacht geen enkele claim op VAM.", punten: w.slice(0, 6).map((c) => ({ tekst: titelVan(c), id: c.id })), naar: w.length ? [{ label: "Toon alles", pad: "/claims?tab=vam" }] : undefined };
  }
  if (/hulp|wat kun|wat kan/.test(s)) return { tekst: "Ik kan claims voor je zoeken, zeggen wat er vandaag moet gebeuren, cijfers geven, een frame opzoeken en formulieren klaarzetten om te printen. Vraag maar!" };
  return vraagFlow(v, rest[1], rest[2]);
}

/** Flow-maatje: a little robot that gives tips on every page and answers questions when you tap it. */
export function FlowMaatje() {
  const { actief, inst, naam, magBewerken } = useStore();
  const loc = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [weg, setWeg] = useState<string | null>(null);
  const [uit, setUit] = useState(() => !!leesProfiel(naam).maatjeUit);
  const [berichten, setBerichten] = useState<Bericht[]>([]);
  const [vraag, setVraag] = useState("");
  const eind = useRef<HTMLDivElement>(null);

  useEffect(() => { const z = () => setUit(!!leesProfiel(naam).maatjeUit); window.addEventListener("claimflow-profiel", z); return () => window.removeEventListener("claimflow-profiel", z); }, [naam]);
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => { eind.current?.scrollIntoView({ block: "end" }); }, [berichten, open]);

  const tip = useMemo<Tip | null>(() => {
    const p = loc.pathname;
    const m = matchPath("/claims/:id", p);
    if (m?.params.id) {
      const c = actief.find((x) => x.id === m.params.id);
      if (!c) return null;
      const mist = statusVan(c) === "nieuw" && !c.uitbesteed ? indienMist(c) : [];
      if (mist.length && magBewerken) return { sleutel: `mist-${c.id}`, tekst: <>Deze claim mist nog <b>{mist.join(", ").toLowerCase()}</b>. Zonder die gegevens kan hij niet worden ingediend.</>, knop: { label: "Nu invullen", naar: `/claims/${c.id}/bewerken` } };
      if (overTermijn(c, inst.dagen)) return { sleutel: `laat-${c.id}`, tekst: <>Deze claim is <b>over de termijn</b> van {inst.dagen} dagen. Vraag VAM om een besluit.</> };
      const d = dagenSinds(c.datum || undefined);
      if (wachtOpVam(c) && d !== null && d >= 7) return { sleutel: `vam-${c.id}`, tekst: <>VAM heeft nog niet gereageerd. Het is al <b>{d} dagen</b> stil.</> };
      return null;
    }
    if (p === "/" || p === "/claims") {
      const nu = werkbak(actief, inst.dagen).filter((x) => x.bak === "nu");
      if (nu.length) return { sleutel: `nu-${nu.length}`, tekst: <>Er {nu.length === 1 ? "vraagt" : "vragen"} <b>{nu.length} {nu.length === 1 ? "claim" : "claims"}</b> nu aandacht. Zal ik ze laten zien?</>, knop: { label: "Laat zien", vraag: "Wat moet ik vandaag doen?" } };
      const vam = actief.filter(wachtOpVam).length;
      if (vam) return { sleutel: `vam-${vam}`, tekst: <><b>{vam} {vam === 1 ? "claim wacht" : "claims wachten"}</b> op een besluit van VAM.</>, knop: { label: "Bekijk", naar: "/claims?tab=vam" } };
      return null;
    }
    if (p.startsWith("/formulieren")) return { sleutel: "formulieren", tekst: <>Kies hoeveel vellen je wilt en tik op <b>Printen</b>. Je krijgt één A4 per vel.</> };
    if (p.startsWith("/frame")) return { sleutel: "frame", tekst: <>Typ een framenummer, dan laat ik <b>alles</b> zien wat er ooit op dat frame is gebeurd.</> };
    if (p === "/nieuw") return { sleutel: "nieuw", tekst: <>Maak een <b>foto van de bon</b>, dan vul ik leverancier, frame en storing voor je in.</> };
    return null;
  }, [loc.pathname, actief, inst.dagen, magBewerken]);

  if (uit || loc.pathname.startsWith("/assistent")) return null;
  const toonTip = !open && tip && weg !== tip.sleutel && !gezien(tip.sleutel);
  const sluitTip = () => { if (tip) { zetGezien(tip.sleutel); setWeg(tip.sleutel); } };

  const stel = (v: string) => {
    const t = v.trim(); if (!t) return;
    setBerichten((b) => [...b, { van: "ik", tekst: t }, { van: "flow", tekst: "", antwoord: vraagMaatje(t, t, actief, inst) }]);
    setVraag(""); setOpen(true);
  };
  const tipKnop = () => { if (!tip?.knop) return; sluitTip(); if (tip.knop.naar) nav(tip.knop.naar); else if (tip.knop.vraag) stel(tip.knop.vraag); };
  const verstuur = (e: FormEvent) => { e.preventDefault(); stel(vraag); };

  return (
    <div className={`fm${open ? " open" : ""}`}>
      {open && (
        <section className="fm-chat" role="dialog" aria-label="Flow-maatje">
          <header><FlowRobot klein /><span><b>Flow</b><small>Je maatje in ClaimFlow</small></span>
            <button type="button" aria-label="Sluiten" onClick={() => setOpen(false)}><Icon naam="kruis" maat={18} /></button></header>
          <div className="fm-gesprek" aria-live="polite">
            {berichten.length === 0 && <p className="fm-flow">Hoi{naam ? ` ${naam.split(" ")[0]}` : ""}! Waar kan ik mee helpen? Vraag iets of tik op een knop.</p>}
            {berichten.map((b, i) => b.van === "ik" ? <p key={i} className="fm-ik">{b.tekst}</p> : (
              <div key={i} className="fm-flow"><p>{b.antwoord?.tekst}</p>
                {b.antwoord?.punten && <ul>{b.antwoord.punten.map((p, j) => <li key={j}>{p.id ? <Link to={`/claims/${p.id}`}>{p.tekst}</Link> : p.tekst}</li>)}</ul>}
                {b.antwoord?.naar && <div className="fm-knoppen">{b.antwoord.naar.map((n) => <Link key={n.pad} to={n.pad}>{n.label}</Link>)}</div>}
              </div>
            ))}
            <div ref={eind} />
          </div>
          <div className="fm-snel">{SNEL.map((s) => <button key={s} type="button" onClick={() => stel(s)}>{s}</button>)}</div>
          <form className="fm-invoer" onSubmit={verstuur}>
            <input value={vraag} onChange={(e) => setVraag(e.target.value)} placeholder="Vraag Flow iets…" aria-label="Vraag aan Flow" enterKeyHint="send" />
            <button type="submit" aria-label="Versturen" disabled={!vraag.trim()}><Icon naam="pijl" maat={18} /></button>
          </form>
        </section>
      )}
      {toonTip && tip && (
        <div className="fm-wolk" role="status">
          <button type="button" className="fm-x" aria-label="Tip sluiten" onClick={sluitTip}><Icon naam="kruis" maat={14} /></button>
          <p>{tip.tekst}</p>
          {tip.knop && <button type="button" className="fm-actie" onClick={tipKnop}>{tip.knop.label}</button>}
        </div>
      )}
      <button type="button" className={`fm-robot${toonTip ? " praat" : ""}`} aria-label={open ? "Flow sluiten" : "Vraag het Flow"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <FlowRobot />
      </button>
    </div>
  );
}

/** The robot itself: petrol head, bordeaux body, gold antenna, blinking eyes. */
export function FlowRobot({ klein }: { klein?: boolean }) {
  return (
    <svg className={`fm-svg${klein ? " klein" : ""}`} viewBox="0 0 80 96" aria-hidden="true">
      <line x1="40" y1="7" x2="40" y2="19" stroke="#C9A45C" strokeWidth="3" strokeLinecap="round" /><circle className="fm-antenne" cx="40" cy="7" r="5" fill="#C9A45C" />
      <rect x="10" y="19" width="60" height="46" rx="18" fill="#0D6F82" /><rect x="16" y="27" width="48" height="30" rx="12" fill="#08404D" />
      <ellipse className="fm-oog" cx="31" cy="42" rx="5" ry="6" fill="#7FE3F2" /><ellipse className="fm-oog" cx="49" cy="42" rx="5" ry="6" fill="#7FE3F2" />
      <path d="M33 51q7 5 14 0" stroke="#7FE3F2" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <rect x="20" y="67" width="40" height="25" rx="10" fill="#9E1B1F" /><circle cx="40" cy="79.5" r="4" fill="#C9A45C" />
    </svg>
  );
}
