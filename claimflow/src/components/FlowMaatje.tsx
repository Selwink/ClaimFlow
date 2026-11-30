import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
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
  const [chatStem, setChatStem] = useState<Stem>("hallo");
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
  const tipStem: Stem = tip && /^(mist|laat|vam)-/.test(tip.sleutel) ? "let" : "hallo";
  const stem: Stem = open ? chatStem : toonTip ? tipStem : "hallo";
  const sluitTip = () => { if (tip) { zetGezien(tip.sleutel); setWeg(tip.sleutel); } };

  const stel = (v: string) => {
    const t = v.trim(); if (!t) return;
    setBerichten((b) => [...b, { van: "ik", tekst: t }, { van: "flow", tekst: "", antwoord: vraagMaatje(t, t, actief, inst) }]);
    setVraag(""); setOpen(true);
    const a = vraagMaatje(t, t, actief, inst);
    setChatStem("denk"); window.setTimeout(() => setChatStem(a.punten?.length || a.naar?.length ? "blij" : "hallo"), 700);
  };
  const tipKnop = () => { if (!tip?.knop) return; sluitTip(); if (tip.knop.naar) nav(tip.knop.naar); else if (tip.knop.vraag) stel(tip.knop.vraag); };
  const verstuur = (e: FormEvent) => { e.preventDefault(); stel(vraag); };

  return (
    <div className={`fm${open ? " open" : ""}`}>
      {open && (
        <section className="fm-chat" role="dialog" aria-label="Flow-maatje">
          <header><FlowRobot klein stem={chatStem} /><span><b>Flow</b><small>Je maatje in ClaimFlow</small></span>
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
        <FlowRobot stem={stem} />
      </button>
    </div>
  );
}

export type Stem = "hallo" | "denk" | "blij" | "let";

/** Eyes and mouth for each mood. */
function gezicht(stem: Stem, cx: number, cy: number, sc: number, kl: string) {
  const ox = 11 * sc, ey = cy - 2 * sc;
  let ogen: string, mond = "";
  if (stem === "blij") ogen = [-1, 1].map((k) => `<path d="M${cx + k * ox - 6 * sc} ${ey + 2 * sc}q${6 * sc} ${-8 * sc} ${12 * sc} 0" stroke="${kl}" stroke-width="${3.2 * sc}" fill="none" stroke-linecap="round"/>`).join("");
  else if (stem === "denk") ogen = [-1, 1].map((k) => `<ellipse cx="${cx + k * ox + 3 * sc}" cy="${ey - 2 * sc}" rx="${4.4 * sc}" ry="${5.4 * sc}" fill="${kl}"/>`).join("");
  else ogen = [-1, 1].map((k) => `<g class="fm-oog"><ellipse cx="${cx + k * ox}" cy="${ey}" rx="${5 * sc}" ry="${6.2 * sc}" fill="${kl}"/><circle cx="${cx + k * ox + 1.8 * sc}" cy="${ey - 2.4 * sc}" r="${1.7 * sc}" fill="#fff" opacity=".9"/></g>`).join("");
  if (stem === "hallo" || stem === "blij") mond = `<path d="M${cx - 8 * sc} ${cy + 8 * sc}q${8 * sc} ${8 * sc} ${16 * sc} 0" stroke="${kl}" stroke-width="${3 * sc}" fill="none" stroke-linecap="round"/>`;
  if (stem === "denk") mond = `<path d="M${cx - 5 * sc} ${cy + 10 * sc}h${9 * sc}" stroke="${kl}" stroke-width="${3 * sc}" stroke-linecap="round"/>`;
  if (stem === "let") mond = `<ellipse cx="${cx}" cy="${cy + 10 * sc}" rx="${4 * sc}" ry="${3.4 * sc}" fill="${kl}"/>`;
  return ogen + mond;
}
/** Small sign next to the head: thinking dots, a green tick or a warning. */
function teken(stem: Stem, x: number, y: number) {
  if (stem === "denk") return `<g class="fm-denk"><circle cx="${x}" cy="${y}" r="5" fill="#C9A45C"/><circle cx="${x + 14}" cy="${y - 10}" r="6.5" fill="#C9A45C"/><circle cx="${x + 30}" cy="${y - 22}" r="8" fill="#C9A45C"/></g>`;
  if (stem === "blij") return `<g><circle cx="${x + 18}" cy="${y - 6}" r="17" fill="#1E9A5A"/><path d="M${x + 10} ${y - 6}l6 6 11-12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  if (stem === "let") return `<g><path d="M${x + 18} ${y - 26}l18 31h-36z" fill="#E8A91C"/><path d="M${x + 18} ${y - 15}v9" stroke="#1A1A20" stroke-width="3.6" stroke-linecap="round"/><circle cx="${x + 18}" cy="${y}" r="2.2" fill="#1A1A20"/></g>`;
  return "";
}
/** Flow as a walking-aid chair (trippelstoel): the backrest is the face screen, armrests are the arms,
 *  the lever with its gold knob is the antenna, and it rolls on a five-star base with castors. */
function roboSvg(stem: Stem, id: string, schaduw: boolean) {
  const zw = stem === "hallo";
  const wiel = (x: number, y: number) => `<g><circle cx="${x}" cy="${y}" r="11" fill="url(#${id}o)"/><circle cx="${x}" cy="${y}" r="4.5" fill="url(#${id}g)"/></g>`;
  return `<defs>
  <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1A93AA"/><stop offset="1" stop-color="#08404D"/></linearGradient>
  <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C83238"/><stop offset="1" stop-color="#6E1015"/></linearGradient>
  <radialGradient id="${id}s" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#0E5563"/><stop offset="1" stop-color="#05232B"/></radialGradient>
  <linearGradient id="${id}o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4A4C55"/><stop offset="1" stop-color="#121318"/></linearGradient>
  <linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F1DCA7"/><stop offset="1" stop-color="#A9853F"/></linearGradient></defs>
  ${schaduw ? `<ellipse cx="110" cy="250" rx="80" ry="8" fill="rgba(20,22,40,.16)"/>` : ""}
  <g class="fm-zweef">
   <path d="M110 206L44 226M110 206L176 226M110 206L110 236M110 206L70 218M110 206L150 218" stroke="#1E1F25" stroke-width="12" stroke-linecap="round"/>
   <path d="M110 204L48 222M110 204L172 222" stroke="rgba(255,255,255,.14)" stroke-width="3" stroke-linecap="round"/>
   ${wiel(44, 232)}${wiel(176, 232)}${wiel(110, 242)}
   <rect x="98" y="160" width="24" height="50" rx="6" fill="url(#${id}o)"/>
   <path d="M98 176h24M98 186h24M98 196h24" stroke="rgba(255,255,255,.12)" stroke-width="2"/>
   <path d="M88 200q-46 -6 -64 -96" stroke="#1E1F25" stroke-width="5" fill="none" stroke-linecap="round"/>
   <circle class="fm-antenne" cx="23" cy="98" r="9" fill="url(#${id}g)"/>
   <rect x="78" y="150" width="64" height="16" rx="6" fill="url(#${id}o)"/>
   <rect x="102" y="108" width="16" height="30" rx="5" fill="url(#${id}o)"/>
   <path d="M54 142l4-26" stroke="#1E1F25" stroke-width="8" stroke-linecap="round"/>
   <rect x="34" y="106" width="40" height="11" rx="5.5" fill="url(#${id}o)"/>
   <rect x="40" y="128" width="140" height="30" rx="15" fill="url(#${id}b)"/>
   <path d="M56 135q54-8 108 0" stroke="rgba(255,255,255,.22)" stroke-width="4" fill="none" stroke-linecap="round"/>
   <g class="${zw ? "fm-zwaai" : ""}">
    <path d="M166 142l-4-26" stroke="#1E1F25" stroke-width="8" stroke-linecap="round"/>
    <rect x="146" y="106" width="40" height="11" rx="5.5" fill="url(#${id}o)"/>
   </g>
   <rect x="50" y="16" width="120" height="100" rx="40" fill="url(#${id}h)"/>
   <rect x="62" y="28" width="96" height="74" rx="30" fill="url(#${id}s)"/>
   <path d="M74 40q28-12 64-6" stroke="rgba(255,255,255,.18)" stroke-width="6" fill="none" stroke-linecap="round"/>
   ${gezicht(stem, 110, 66, 1.2, "#7FE3F2")}
  </g>${teken(stem, 162, 26)}`;
}

/** The robot itself, in one of its four moods. */
export function FlowRobot({ klein, stem = "hallo" }: { klein?: boolean; stem?: Stem }) {
  const id = "fr" + useId().replace(/[^a-zA-Z0-9]/g, "");
  return <svg className={`fm-svg${klein ? " klein" : ""}`} viewBox="-6 -10 236 270" aria-hidden="true" dangerouslySetInnerHTML={{ __html: roboSvg(stem, id, !klein) }} />;
}
