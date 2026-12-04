import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import type { Claim } from "../lib/types";
import { useStore } from "../state/Store";
import { isOpen, som, statusVan, titelVan } from "../lib/claims";
import { euro, euroKort } from "../lib/format";
import { geclaimdDezeMaand, teruggehaaldPerMaand } from "../lib/team";
import { Icon } from "./Icon";
import { SnelZoek } from "./SnelZoek";
import { LogoMerk } from "./LogoMerk";
import { openPalet } from "./Palet";
import type { IconNaam } from "./Icon";
import { useNavigate } from "react-router-dom";
import { useToast } from "../state/Toast";

/** Find a claim by pointing the camera at the frame-number sticker (or a receipt): reads the text and matches frame, purchase, provision or claim number. */
function CameraZoek({ rij }: { rij?: boolean }) {
  const { actief } = useStore();
  const nav = useNavigate();
  const toast = useToast();
  const inp = useRef<HTMLInputElement>(null);
  const [bezig, setBezig] = useState(false);
  const norm = (v?: string | null) => (v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  const lees = async (f?: File | null) => {
    if (!f) return;
    setBezig(true); toast("Sticker wordt gelezen…");
    try {
      const { leesBestand } = await import("../lib/lgar");
      const { tekst } = await leesBestand(f);
      const tokens = [...new Set(tekst.toUpperCase().split(/[^A-Z0-9-]+/).map(norm).filter((t) => t.length >= 5))];
      const raak = actief.filter((c) => [c.frame, c.inkoopnummer, c.voorziening, c.nummer].map(norm).some((v) => v.length >= 5 && tokens.some((t) => t.includes(v) || v.includes(t))));
      if (raak.length === 1) { toast(`Gevonden: ${titelVan(raak[0])}`); nav(`/claims/${raak[0].id}`); }
      else if (raak.length > 1) { toast(`${raak.length} claims gevonden`); nav(`/claims?zoek=${encodeURIComponent(tokens[0] || "")}`); }
      else toast(tokens.length ? `Geen claim gevonden voor ${tokens.slice(0, 2).join(", ")}` : "Geen nummer gelezen. Probeer dichterbij en met meer licht.");
    } catch { toast("Lezen lukte niet. Probeer het nog eens."); }
    finally { setBezig(false); }
  };
  return (
    <>
      {rij ? (
        <button type="button" className="pf-cam-rij" onClick={() => inp.current?.click()} disabled={bezig} style={{ ["--mk" as string]: "#0E6B80" }}>
          <i><Icon naam="camera" maat={18} /></i><span><b>Zoek met camera</b><em>Richt op de framenummer-sticker</em></span>
        </button>
      ) : (
        <button type="button" className={`pf-cam${bezig ? " bezig" : ""}`} onClick={() => inp.current?.click()} disabled={bezig} aria-label="Zoek een claim met de camera (framenummer)" title="Zoek met de camera">
          <Icon naam="camera" maat={19} />
        </button>
      )}
      <input ref={inp} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void lees(e.target.files?.[0]); e.target.value = ""; }} />
    </>
  );
}

/** Every page gets its own Medipoint colour. */
const KLEUR: Record<string, string> = { "/": "#D3261D", "/claims": "#3FB2C6", "/bord": "#7C5AD6", "/notities": "#E8A91C", "/frame": "#0D6F82", "/onderdelen": "#B8924A", "/voorraad": "#B8924A", "/formulieren": "#9E1B1F", "/formulieren/keuring": "#0D6F82", "/formulieren/rapportage": "#AE2535", "/leveranciers": "#3E4A66", "/uitbesteed": "#C9478E", "/rapportage": "#1E9A5A", "/datums": "#F08A3C", "/assistent": "#5A8DEE", "/prullenbak": "#8E9099", "/beheer": "#0E6B80" };
const MENU: Array<{ groep: string; items: Array<[string, string, IconNaam, string]> }> = [
  { groep: "Werk", items: [["/", "Home", "huis", "Wat er vandaag moet gebeuren"], ["/claims", "Claims", "lijst", "Alle claims met filters"], ["/bord", "Flow-bord", "bord", "Claims per status slepen"], ["/notities", "Notities", "notitie", "Alle notities"], ["/frame", "Framenummer", "zoek", "Alles wat er op één frame gebeurde"]] },
  { groep: "Formulieren", items: [["/formulieren", "Garantie- & bestelformulier", "printer", "Formulier voor de monteur uitprinten"], ["/formulieren/keuring", "Keuring bedden", "vink", "Keuringsformulier uitprinten"], ["/formulieren/rapportage", "Technische rapportage", "printer", "Reparatievoorstel zorgverzekeraar uitprinten"]] },
  { groep: "Overzicht", items: [["/leveranciers", "Leveranciers", "fabriek", "Scores en totalen"], ["/uitbesteed", "Uitbesteed", "extern", "Wat de leverancier oppakt"], ["/rapportage", "Rapportage", "grafiek", "Cijfers en grafieken"], ["/datums", "Datums", "agenda", "Ontbrekende datums aanvullen"]] },
  { groep: "Meer", items: [["/assistent", "Assistent Flow", "robot", "Vraag het Flow"], ["/prullenbak", "Prullenbak", "prullenbak", "Verwijderde claims"], ["/beheer", "Profiel", "persoon", "Account en instellingen"]] },
];

/** Dropdown menu on the left of the top band: every page, grouped, opens below the button. */
function MenuDropdown() {
  const { magBewerken, naam, rol, uitloggen } = useStore();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number }>({ top: 80, left: 16 });
  const loc = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [loc.pathname]);
  useEffect(() => {
    if (!open) return;
    const buiten = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", buiten); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", buiten); document.removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <div className="pf-menu" ref={ref}>
      <button type="button" className={`pf-menu-k${open ? " open" : ""}`} aria-label="Menu" aria-expanded={open} aria-controls="pf-menu-lijst" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPos({ top: r.bottom + 10, left: Math.max(12, r.left) }); setOpen((o) => !o); }}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} /></svg>
      </button>
      {open && (
        <nav className="pf-menu-lijst" id="pf-menu-lijst" aria-label="Alle pagina's" style={{ top: pos.top, left: pos.left }}>
          <div className="pf-menu-groep pf-menu-snel"><small>Snel</small>
            {magBewerken && <NavLink to="/nieuw" className="pf-menu-nieuw" style={{ ["--mk" as string]: "#D3261D" }}><i><Icon naam="plus" maat={18} /></i><span><b>Nieuwe claim</b><em>LGAR-bon scannen of invullen</em></span></NavLink>}
            <button type="button" className="pf-cam-rij" onClick={() => { setOpen(false); openPalet(); }}><i style={{ color: "#5A8DEE", background: "color-mix(in srgb,#5A8DEE 13%,#fff)" }}><Icon naam="zoek" maat={18} /></i><span><b>Zoeken</b><em>Claim, leverancier of actie · Ctrl K</em></span></button>
            <span className="pf-menu-cam"><CameraZoek rij /></span>
          </div>
          {MENU.map((g) => (
            <div key={g.groep} className="pf-menu-groep">
              <small>{g.groep}</small>
              {g.items.map(([naar, label, ic, sub]) => (
                <NavLink key={naar} to={naar} end={naar === "/" || naar === "/formulieren"} style={{ ["--mk" as string]: KLEUR[naar] }}><i><Icon naam={ic} maat={18} /></i><span><b>{label}</b><em>{sub}</em></span></NavLink>
              ))}
            </div>
          ))}
          <div className="pf-menu-uit">
            <span className="pf-menu-wie"><b>{naam || "Account"}</b><em>{rol === "beheer" ? "Beheerder" : "Alleen kijken"}</em></span>
            <button type="button" onClick={() => { setOpen(false); uitloggen(); }}><Icon naam="uitloggen" maat={18} /> Uitloggen</button>
          </div>
        </nav>
      )}
    </div>
  );
}

/** Top band: dropdown menu, logo, search and + new claim — everything else lives in the menu. */
export function PfBand() {
  const { magBewerken, actief, inst } = useStore();
  // monthly goal, small under the ClaimFlow word
  const doel = inst.maanddoel || 3000;
  const pct = actief.length ? Math.min(100, Math.round((geclaimdDezeMaand(actief).bedrag / doel) * 100)) : null;
  return (
    <header className="pf-band">
      <MenuDropdown />
      <Link to="/" className="pf-logo" aria-label="Home"><LogoMerk maat={30} /><b className="pf-woord">ClaimFlow</b>{pct != null && (
        <span className={`top-doel${pct >= 100 ? " ok" : ""}`} aria-label={`Maanddoel ${pct}%`}><span className="top-doelbalk"><i style={{ width: `${pct}%` }} /></span><b>{pct}%</b><span className="top-doelvan"> van doel € {new Intl.NumberFormat("nl-NL").format(doel)}</span></span>
      )}</Link>
      <SnelZoek />
      {magBewerken && <span className="pf-acties"><Link to="/nieuw" className="pf-plus" aria-label="Nieuwe claim" title="Nieuwe claim"><Icon naam="plus" maat={20} /></Link></span>}
      <i className="pf-streep" aria-hidden="true"><b /><b /><b /><b /><b /></i>
    </header>
  );
}

type Bereik = "1W" | "1M" | "3M" | "1J" | "MAX";
const MAANDEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

/** Smooth path through points (Catmull-Rom → cubic Bézier). */
function glad(p: Array<[number, number]>, onder = Infinity, boven = -Infinity) {
  if (p.length < 2) return "";
  const k = (y: number) => Math.min(onder, Math.max(boven, y));
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
    d += ` C${b[0] + (c[0] - a[0]) / 6},${k(b[1] + (c[1] - a[1]) / 6)} ${c[0] - (e[0] - b[0]) / 6},${k(c[1] - (e[1] - b[1]) / 6)} ${c[0]},${c[1]}`;
  }
  return d;
}

function reeks(claims: Claim[], bereik: Bereik): Array<{ label: string; bedrag: number }> {
  const geh = claims.filter((c) => statusVan(c) === "gehonoreerd");
  const datumVan = (c: Claim) => (c.notities || []).filter((n) => n.naar === "gehonoreerd").pop()?.d?.slice(0, 10) || (c.periode ? `${c.periode}-15` : c.datum || "");
  const nu = new Date();
  if (bereik === "1W" || bereik === "1M") {
    const n = bereik === "1W" ? 7 : 10, stap = bereik === "1W" ? 1 : 3;
    return Array.from({ length: n }, (_, i) => {
      const e = new Date(nu); e.setDate(e.getDate() - (n - 1 - i) * stap);
      const b = new Date(e); b.setDate(b.getDate() - (stap - 1));
      const eS = e.toISOString().slice(0, 10), bS = b.toISOString().slice(0, 10);
      return { label: `${String(e.getDate()).padStart(2, "0")}/${String(e.getMonth() + 1).padStart(2, "0")}`, bedrag: som(geh.filter((c) => { const x = datumVan(c); return x >= bS && x <= eS; })) };
    });
  }
  const pm = teruggehaaldPerMaand(claims);
  const n = bereik === "3M" ? 3 : bereik === "1J" ? 12 : Math.max(12, pm.size);
  return Array.from({ length: Math.max(n, 4) }, (_, i) => {
    const x = new Date(nu.getFullYear(), nu.getMonth() - (Math.max(n, 4) - 1 - i), 1);
    const k = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
    return { label: MAANDEN[x.getMonth()], bedrag: pm.get(k)?.bedrag || 0 };
  });
}

/** Home dashboard (design "Portfolio"): overview card, wave chart, supplier panel with ring. */
export function PortfolioDash() {
  const { actief, magBewerken } = useStore();
  const [bereik, setBereik] = useState<Bereik>("1J");
  const d = useMemo(() => {
    const geh = actief.filter((c) => statusVan(c) === "gehonoreerd"), afg = actief.filter((c) => statusVan(c) === "afgewezen");
    const open = actief.filter((c) => isOpen(c) && !c.uitbesteed), uit = actief.filter((c) => c.uitbesteed && statusVan(c) !== "afgewezen");
    const levs = new Map<string, Claim[]>();
    for (const c of actief) { const k = (c.leverancier || "").trim(); if (k) levs.set(k, [...(levs.get(k) || []), c]); }
    const top = [...levs.entries()].map(([naam, l]) => ({ naam, l, terug: som(l.filter((c) => statusVan(c) === "gehonoreerd")) })).sort((a, b) => b.terug - a.terug)[0];
    return { geh, afg, open, uit, top };
  }, [actief]);
  const punten = useMemo(() => reeks(actief, bereik), [actief, bereik]);
  const max = Math.max(1, ...punten.map((p) => p.bedrag));
  const W = 640, H = 220, X0 = 10, Y0 = 16;
  const pts: Array<[number, number]> = punten.map((p, i) => [X0 + (i / Math.max(1, punten.length - 1)) * (W - 2 * X0), Y0 + (1 - p.bedrag / max) * (H - Y0 - 24)]);
  const piek = punten.reduce((b, p, i) => (p.bedrag > punten[b].bedrag ? i : b), 0);
  const lijn = glad(pts, H - 24, Y0);
  const top = d.top, topGeh = top ? top.l.filter((c) => statusVan(c) === "gehonoreerd").length : 0, topAfg = top ? top.l.filter((c) => statusVan(c) === "afgewezen").length : 0;
  const graad = top && topGeh + topAfg ? Math.round((topGeh / (topGeh + topAfg)) * 100) : 0;
  const o = 2 * Math.PI * 46;

  const cijfer = (label: string, bedrag: number, n: number, kl: string) => (
    <div className="pf-cijfer"><small>{label} <em className={kl}>{n} {n === 1 ? "claim" : "claims"}</em></small><b><sup>€</sup>{euro(bedrag).replace("€", "").trim()}</b></div>
  );

  return (
    <section className="pf-dash" aria-label="Overzicht">
      <div className="pf-links">
        <div className="pf-kaart pf-overall">
          <div className="pf-kop"><h2>Totaal overzicht</h2>
            <span className="pf-knoppen"><Link to="/rapportage" className="pf-uit">Rapportage</Link>{magBewerken && <Link to="/nieuw" className="pf-oranje">Nieuwe claim +</Link>}</span></div>
          <div className="pf-cijfers">
            {cijfer("Teruggehaald", som(d.geh), d.geh.length, "op")}
            {cijfer("Uitbesteed", som(d.uit), d.uit.length, "op")}
            {cijfer("Nog open", som(d.open), d.open.length, "op")}
            {cijfer("Afgewezen", som(d.afg), d.afg.length, "neer")}
          </div>
        </div>
        <div className="pf-kaart pf-stat">
          <div className="pf-kop"><h2>Overzicht teruggehaald</h2></div>
          <div className="pf-stat-kop">
            <span className="pf-badge"><LogoMerk maat={30} /></span>
            <div><small>Totaal in deze periode</small><b><sup>€</sup>{euro(punten.reduce((s, p) => s + p.bedrag, 0)).replace("€", "").trim()}</b></div>
            <span className="pf-tabs" role="tablist">{(["1W", "1M", "3M", "1J", "MAX"] as Bereik[]).map((b) => <button key={b} type="button" role="tab" aria-selected={b === bereik} onClick={() => setBereik(b)}>{b}</button>)}</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="pf-golf" role="img" aria-label="Teruggehaald over tijd">
            <defs>
              <linearGradient id="pf-lijn" x1="0" x2="1"><stop offset="0" stopColor="#FF4FA3" /><stop offset=".55" stopColor="#E0459B" /><stop offset="1" stopColor="#FF8A3D" /></linearGradient>
              <linearGradient id="pf-vlak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#FF4FA3" stopOpacity=".22" /><stop offset="1" stopColor="#FF4FA3" stopOpacity="0" /></linearGradient>
            </defs>
            {[0, 1, 2, 3].map((i) => <line key={i} x1="0" x2={W} y1={Y0 + i * ((H - Y0 - 24) / 3)} y2={Y0 + i * ((H - Y0 - 24) / 3)} className="pf-raster" />)}
            <path d={`${lijn} L${pts[pts.length - 1][0]},${H - 24} L${pts[0][0]},${H - 24} Z`} fill="url(#pf-vlak)" />
            <path d={lijn} fill="none" stroke="url(#pf-lijn)" strokeWidth="3.5" strokeLinecap="round" />
            {punten[piek].bedrag > 0 && <g>
              <line x1={pts[piek][0]} x2={pts[piek][0]} y1={pts[piek][1]} y2={H - 24} className="pf-piek-lijn" />
              <circle cx={pts[piek][0]} cy={pts[piek][1]} r="7" fill="#fff" stroke="#1A1A1A" strokeWidth="3" />
              <rect x={Math.min(W - 120, Math.max(0, pts[piek][0] - 60))} y={Math.max(0, pts[piek][1] - 44)} width="120" height="30" rx="8" className="pf-tip" />
              <text x={Math.min(W - 60, Math.max(60, pts[piek][0]))} y={Math.max(20, pts[piek][1] - 24)} textAnchor="middle" className="pf-tip-t">{euroKort(punten[piek].bedrag)} · {punten[piek].label}</text>
            </g>}
            {punten.map((p, i) => <text key={i} x={pts[i][0]} y={H - 4} textAnchor="middle" className={`pf-as${i === piek ? " a" : ""}`}>{p.label}</text>)}
          </svg>
        </div>
      </div>
      <aside className="pf-kaart pf-rechts">
        {top ? <>
          <div className="pf-lev"><span className="pf-badge">{top.naam.slice(0, 1)}</span><div><b>{top.naam}</b><small>BESTE LEVERANCIER</small></div></div>
          <div className="pf-sub"><small>Teruggehaald</small><b><sup>€</sup>{euro(top.terug).replace("€", "").trim()}</b><Link to={`/leveranciers/${encodeURIComponent(top.naam)}`}>Leverancier bekijken ↗</Link></div>
          <svg viewBox="0 0 120 120" className="pf-ring" role="img" aria-label={`${graad}% gehonoreerd`}>
            <defs><linearGradient id="pf-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#A855F7" /><stop offset=".5" stopColor="#3B82F6" /><stop offset="1" stopColor="#F59E0B" /></linearGradient></defs>
            <circle cx="60" cy="60" r="46" fill="none" stroke="#262626" strokeWidth="9" />
            <circle cx="60" cy="60" r="46" fill="none" stroke="url(#pf-ring)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(graad / 100) * o} ${o}`} transform="rotate(-90 60 60)" />
            <text x="60" y="52" textAnchor="middle" className="pf-ring-l">Gehonoreerd</text>
            <text x="60" y="74" textAnchor="middle" className="pf-ring-v">{graad}%</text>
          </svg>
          <dl className="pf-lijst">
            <div><dt>Claims</dt><dd>{top.l.length}</dd></div>
            <div><dt>Gehonoreerd</dt><dd className="op">{topGeh}</dd></div>
            <div><dt>Afgewezen</dt><dd>{topAfg}</dd></div>
            <div><dt>Open</dt><dd>{top.l.filter(isOpen).length}</dd></div>
            <div><dt>Laatste</dt><dd>{titelVan(top.l[top.l.length - 1])}</dd></div>
          </dl>
          <Link to="/claims" className="pf-uit pf-vol">Claims bekijken</Link>
          {magBewerken && <Link to="/nieuw" className="pf-oranje pf-vol">Nieuwe claim</Link>}
        </> : <p className="t-zacht">Nog geen leveranciers.</p>}
      </aside>
    </section>
  );
}
