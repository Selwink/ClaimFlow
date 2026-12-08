import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Claim } from "../lib/types";
import { useStore } from "../state/Store";
import { afgehandeldOp, dagenOpen, doorlooptijd, isOpen, levLetters, overTermijn, som, statusVan, titelVan } from "../lib/claims";
import { dezeMaand, euroKort } from "../lib/format";
import "../styles/mphome.css";
import "../styles/sitehome.css";
import { claimMaand, geclaimdDezeMaand, geclaimdPerMaand, vorigeMaand } from "../lib/team";
import { IllKlok } from "./HomeIll";
import { MaandDoel } from "./MaandDoel";
import { openPalet } from "./Palet";
import { RETOUR_EERDER, haalRetouren, type Retour } from "../lib/api";
import { metRegel } from "../lib/claims";
import { laterDatum, laterTekst, VAM_GEVRAAGD, werkbak, type Taak } from "../lib/werkbak";

/** "Nu doen": one task at a time with the button that does it; after doing it the next task slides in. */
/** "vandaag", "gisteren", "3 dagen geleden" or a short date. */
function wanneerGeclaimd(iso: string) {
  const d = Math.round((Date.parse(`${new Date().toISOString().slice(0, 10)}T12:00:00`) - Date.parse(`${iso}T12:00:00`)) / 864e5);
  return d <= 0 ? "vandaag" : d === 1 ? "gisteren" : d < 7 ? `${d} dagen geleden` : new Date(`${iso}T12:00:00`).toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}

export function NuDoen() {
  const { actief, inst, magBewerken, bewaar, zetStatus, naam } = useStore();
  const taken = useMemo(() => werkbak(actief, inst.dagen).filter((t) => t.bak !== "wacht"), [actief, inst.dagen]);
  const [overslaan, setOverslaan] = useState<string[]>([]);
  const [bezig, setBezig] = useState(false);
  const [anim, setAnim] = useState(0);
  const lijst = taken.filter((t) => !overslaan.includes(t.claim.id));
  const t: Taak | undefined = lijst[0];
  const gm = geclaimdDezeMaand(actief);
  const doe = async (f: () => Promise<unknown>) => { setBezig(true); try { await f(); } finally { setBezig(false); setAnim((n) => n + 1); } };
  const notitie = (tekst: string, melding: string) => doe(() => bewaar([metRegel(t!.claim, tekst, naam)], melding, [t!.claim]));
  if (!t) return (
    <div className="hd-nu hd-nu-groen hd-in aan" data-s="uit">
      <span className="hd-nu-lab"><i />Klaar voor vandaag</span>
      <span className="hd-nu-t"><b>Alles staat op schema</b><small>Deze maand {euroKort(gm.bedrag)} geclaimd{overslaan.length ? ` · ${overslaan.length} overgeslagen` : ""}</small></span>
      {overslaan.length ? <button type="button" className="hd-nu-k" onClick={() => setOverslaan([])}>Opnieuw ↺</button> : <Link to="/rapportage" className="hd-nu-k">Rapportage →</Link>}
    </div>
  );
  const c = t.claim, dagen = t.dagen ?? 0, kl = t.reden === "termijn" ? "rood" : t.reden === "bijna" || t.reden === "stil" ? "geel" : "geel";
  const titel = t.reden === "termijn" ? `${titelVan(c)} staat ${dagen - inst.dagen} ${dagen - inst.dagen === 1 ? "dag" : "dagen"} over de termijn`
    : t.reden === "indienen" ? `${titelVan(c)} is klaar om in te dienen`
    : t.reden === "inkoop" ? `${titelVan(c)}: inkoopnummer ontbreekt`
    : `${titelVan(c)}: termijn bijna om`;
  const sub = `${c.leverancier || "Leverancier"}${c.bedrag ? ` · € ${heel(Number(c.bedrag))}` : ""} · ${t.tekst}`;
  const hoofd = !magBewerken ? <Link to={`/claims/${c.id}`} className="hd-nu-k">Open claim →</Link>
    : t.reden === "termijn" ? <button type="button" className="hd-nu-k" disabled={bezig} onClick={() => void notitie(VAM_GEVRAAGD, "VAM gevraagd: claim staat bij Wacht")}>✓ VAM gevraagd</button>
    : t.reden === "indienen" ? <button type="button" className="hd-nu-k" disabled={bezig} onClick={() => void doe(() => zetStatus([c.id], "ingediend"))}>→ Dien in</button>
    : t.reden === "inkoop" ? <Link to={`/claims/${c.id}/bewerken`} className="hd-nu-k">Aanvullen →</Link>
    : <Link to={`/claims/${c.id}`} className="hd-nu-k">Open claim →</Link>;
  return (
    <div className={`hd-nu hd-nu-${kl} hd-in aan hd-nu-taak`} data-s="uit" key={`${c.id}-${anim}`}>
      <span className="hd-nu-tek"><IllKlok /></span>
      <span className="hd-nu-lab"><i />Nu doen · {lijst.length === 1 ? "laatste taak" : `1 van ${lijst.length}`}</span>
      <span className="hd-nu-t"><b>{titel}</b><small>{sub}</small></span>
      <span className="hd-nu-acties">
        {hoofd}
        <Link to={`/claims/${c.id}`} className="hd-nu-z" aria-label={`Open ${titelVan(c)}`}>Open</Link>
        {magBewerken && t.reden !== "inkoop" && <button type="button" className="hd-nu-z" disabled={bezig} onClick={() => void notitie(laterTekst(laterDatum()), `${titelVan(c)} een week opgeschoven`)}>Later</button>}
        {lijst.length > 1 && <button type="button" className="hd-nu-z" onClick={() => { setOverslaan((o) => [...o, c.id]); setAnim((n) => n + 1); }} aria-label="Volgende taak">›</button>}
      </span>
    </div>
  );
}

const DAGEN = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const heel = (n: number) => new Intl.NumberFormat("nl-NL", { maximumFractionDigits: 0 }).format(Math.round(n));

const BLOEM = Array.from({ length: 12 }, (_, i) => [50 + 33 * Math.cos((i * Math.PI) / 6), 50 + 33 * Math.sin((i * Math.PI) / 6)]);

function Bloem({ children }: { children: React.ReactNode }) {
  return (
    <div className="hd-bloem" aria-hidden="true">
      <svg viewBox="0 0 100 100">{BLOEM.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="14" fill="#DA2F24" />)}<circle cx="50" cy="50" r="36" fill="#DA2F24" /></svg>
      <span>{children}</span>
    </div>
  );
}

/* white line icons for the "Direct naar" tiles (drawn on the red tile) */
const R = "#C8281F";
const TEGEL_ICOON: Record<string, JSX.Element> = {
  scan: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round"><rect x="20" y="6" width="40" height="50" rx="3" fill="#fff" stroke="none" /><path d="M28 18h24M28 26h24M28 34h14" stroke={R} /><path d="M4 14V6h10M86 14V6H76M4 48v8h10M86 48v8H76" /><path d="M10 31h70" /></svg>,
  claims: <svg viewBox="0 0 90 62" fill="#fff"><rect x="8" y="8" width="10" height="10" rx="2" /><rect x="26" y="9" width="56" height="8" rx="4" /><rect x="8" y="26" width="10" height="10" rx="2" /><rect x="26" y="27" width="56" height="8" rx="4" /><rect x="8" y="44" width="10" height="10" rx="2" /><rect x="26" y="45" width="40" height="8" rx="4" /></svg>,
  bord: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round"><rect x="6" y="6" width="22" height="50" rx="3" /><rect x="34" y="6" width="22" height="34" rx="3" /><rect x="62" y="6" width="22" height="42" rx="3" /><path d="M11 16h12M11 24h12M39 16h12M67 16h12M67 24h12" strokeLinecap="round" /></svg>,
  uit: <svg viewBox="0 0 90 62" fill="#fff"><path d="M30 8h54v38H30z" /><path d="M28 18H14l-10 12v16h24z" /><path d="M8 30l8-9h8v9z" fill={R} /><path d="M40 46l10-38h8L48 46z" fill={R} /><circle cx="20" cy="50" r="8" stroke={R} strokeWidth="3" /><circle cx="70" cy="50" r="8" stroke={R} strokeWidth="3" /></svg>,
  lev: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round"><path d="M10 56V22l16-10v44M26 56V14l18 10v32M44 56V30l18-10v36M62 56V24l18 8v24" /><path d="M4 56h82" /></svg>,
  form: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinejoin="round"><rect x="26" y="4" width="38" height="16" rx="2" /><rect x="12" y="20" width="66" height="26" rx="4" fill="#fff" /><rect x="26" y="36" width="38" height="22" rx="2" fill={R} /><path d="M33 44h24M33 51h16" strokeLinecap="round" /></svg>,
  rap: <svg viewBox="0 0 90 62" fill="#fff"><rect x="10" y="34" width="12" height="22" rx="2" /><rect x="30" y="22" width="12" height="34" rx="2" /><rect x="50" y="28" width="12" height="28" rx="2" /><rect x="70" y="8" width="12" height="48" rx="2" /></svg>,
  zoek: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round"><circle cx="40" cy="28" r="18" /><path d="M54 42l14 14" /></svg>,
  plus: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.6" strokeLinecap="round"><rect x="22" y="4" width="46" height="54" rx="6" /><path d="M45 19v24M33 31h24" /></svg>,
  retour: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8h22c4 0 6 3 6 6v14H18z" fill="#fff" /><path d="M14 28h36v8H14z" fill="#fff" /><path d="M20 36l-4 14M44 36l4 14M12 50h40" /><path d="M58 22h16a10 10 0 0 1 0 20H62" /><path d="M64 14l-8 8 8 8" /></svg>,
  klok: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="45" cy="31" r="25" /><path d="M45 16v15l10 7" /></svg>,
};


/* 3D scene from the public site: glass chair with the broken column marked, built once as an SVG string */
/* trippelstoel (seat lift chair) in glass: padded back and seat, T-armrests, actuator column marked as broken, curved legs on castors, lift lever with ball */
const WIEL_A = [[112, 226], [256, 222]]; // back castors
const WIEL_V = [[62, 268], [298, 262]];  // front castors
const poot = ([x, y]: number[], dy: number) => `<path d="M181 250Q${(181 + x) / 2} ${(250 + y) / 2 + dy} ${x} ${y - 6}"/>`;
const wiel = ([x, y]: number[]) => `<rect x="${x - 3}" y="${y - 12}" width="6" height="10" rx="2" fill="#3E4A66"/><circle cx="${x}" cy="${y + 5}" r="12" fill="#2A2A30"/><circle cx="${x}" cy="${y + 5}" r="4.5" fill="#8E9099"/>`;
const STOEL = `<defs><linearGradient id="shfr" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#3FB2C6"/><stop offset=".55" stop-color="#7C5AD6"/><stop offset="1" stop-color="#F6A0B6"/></linearGradient>
<linearGradient id="shglas" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".92"/><stop offset=".6" stop-color="#E9E2FA" stop-opacity=".62"/><stop offset="1" stop-color="#D6F1F5" stop-opacity=".68"/></linearGradient>
<linearGradient id="shblok" x1="0" x2="1"><stop offset="0" stop-color="#56627F"/><stop offset=".5" stop-color="#3E4A66"/><stop offset="1" stop-color="#2C3550"/></linearGradient>
<radialGradient id="shhot"><stop offset="0" stop-color="#D3261D" stop-opacity=".55"/><stop offset="1" stop-color="#D3261D" stop-opacity="0"/></radialGradient>
<linearGradient id="shbeam" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3FB2C6" stop-opacity="0"/><stop offset=".5" stop-color="#3FB2C6" stop-opacity=".55"/><stop offset="1" stop-color="#3FB2C6" stop-opacity="0"/></linearGradient>
<clipPath id="shcl"><rect width="340" height="300"/></clipPath></defs>
<ellipse cx="180" cy="284" rx="150" ry="11" fill="rgba(40,30,90,.14)"/>
<g stroke-linecap="round" stroke-linejoin="round">
<g fill="none" stroke="url(#shfr)" stroke-width="11" opacity=".85">${WIEL_A.map((w) => poot(w, -4)).join("")}</g>${WIEL_A.map(wiel).join("")}
<path d="M114 250C86 228 70 182 60 116" fill="none" stroke="url(#shfr)" stroke-width="5"/><circle cx="59" cy="107" r="10" fill="#7C5AD6"/><circle cx="56" cy="104" r="3.5" fill="#fff" opacity=".7"/>
<rect x="155" y="86" width="15" height="34" rx="5" fill="url(#shblok)"/>
<path d="M120 20c0-12 9-18 21-18h42c14 0 23 8 23 20v50c0 12-8 20-20 20h-48c-12 0-18-8-18-20z" fill="url(#shglas)" stroke="url(#shfr)" stroke-width="4"/><path d="M134 16h56" stroke="#fff" stroke-width="6" opacity=".9"/>
<path d="M118 158l-24 6M122 166l-28 12" stroke="#3E4A66" stroke-width="5"/>
<path d="M98 130c0-10 8-16 20-16h130c14 0 24 6 24 18v6c0 12-10 20-24 22l-130 2c-12 0-20-6-20-16z" fill="url(#shglas)" stroke="#E8A91C" stroke-width="4"/><path d="M116 124h128" stroke="#fff" stroke-width="5" opacity=".9"/>
<path d="M106 140V100" stroke="#3E4A66" stroke-width="9"/><rect x="72" y="90" width="66" height="14" rx="7" fill="url(#shfr)"/>
<path d="M262 132V88" stroke="#3E4A66" stroke-width="9"/><rect x="236" y="78" width="66" height="14" rx="7" fill="url(#shfr)"/>
<rect x="146" y="160" width="72" height="22" rx="6" fill="url(#shblok)"/><rect x="216" y="166" width="14" height="10" rx="3" fill="#3E4A66"/>
<circle cx="181" cy="212" r="54" fill="url(#shhot)"/><rect x="158" y="180" width="46" height="66" rx="7" fill="#D3261D"/><rect x="162" y="184" width="11" height="58" rx="3" fill="#fff" opacity=".2"/><path d="M181 186V238" stroke="#fff" stroke-width="2.5" stroke-dasharray="4 7"/>
<rect x="156" y="242" width="50" height="14" rx="5" fill="url(#shblok)"/>
<g fill="none" stroke="url(#shfr)" stroke-width="13">${WIEL_V.map((w) => poot(w, 10)).join("")}</g>${WIEL_V.map(wiel).join("")}
</g>
<g clip-path="url(#shcl)"><g class="sh-scan"><rect x="-10" y="-20" width="360" height="44" fill="url(#shbeam)"/><line x1="-10" y1="2" x2="350" y2="2" stroke="#3FB2C6" stroke-width="1.5"/></g></g>`;

const Orb = ({ banen }: { banen?: boolean }) => (
  <span className={`sh-orb${banen ? " sh-orb3" : ""}`} aria-hidden="true">{banen && <><span className="sh-baan" /><span className="sh-baan b" /></>}<span className="sh-ring" /><span className="sh-ring b" /><span className="sh-r" /><span className="sh-k" /></span>
);

/* tile colours: the site's icon squares */
const TEGEL_KLEUR: Record<string, string> = { scan: "#D3261D", zoek: "#3FB2C6", claims: "#7C5AD6", bord: "#3FB2C6", uit: "#E8A91C", lev: "#1E9A5A", form: "#3E4A66", retour: "#2BA3AB", rap: "#1E9A5A", plus: "#D3261D", klok: "#E8A91C" };
const TEGEL_SUB: Record<string, string> = { scan: "Foto of pdf, velden vullen zichzelf", zoek: "Naam, nummer of leverancier", claims: "Alle claims met hun termijn", bord: "Waar elke claim nu staat", uit: "Wat partners voor ons claimen", lev: "Contact en doorlooptijd", form: "Formulieren per leverancier", retour: "Stoelen terug op framenummer", rap: "Wat er per maand terugkomt", plus: "Zelf een claim invullen", klok: "Het rapport van deze maand" };

/** Home in the Medipoint style with a premium finish: last claim, greeting, two banners, red "Direct naar" tiles, totals. */
export function HuisDash() {
  const { actief, inst, naam, magBewerken } = useStore();
  const wortel = useRef<HTMLElement>(null);
  // chairs sent back to Wellco, for the "Stoelen retour naar Wellco" card
  const [retouren, setRetouren] = useState<Retour[] | null>(null);
  useEffect(() => { haalRetouren().then(setRetouren).catch(() => setRetouren(null)); }, []);
  const rtWeg = (retouren || []).length;
  const rtMaand = (retouren || []).filter((r) => (r.verstuurd || r.klaar).slice(0, 7) === new Date().toISOString().slice(0, 7)).length;
  // 3D: tiles, banners and cards tilt toward the mouse, with a moving light spot
  useEffect(() => {
    const el = wortel.current; if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const af: Array<() => void> = [];
    el.querySelectorAll<HTMLElement>("[data-tel]").forEach((b) => {
      const n = Number(b.dataset.tel); if (!n) return; const t0 = performance.now();
      const stap = (nu: number) => { const p = Math.min(1, (nu - t0) / 1400), e = 1 - Math.pow(1 - p, 4); b.textContent = `€ ${heel(n * e)}`; if (p < 1) requestAnimationFrame(stap); };
      requestAnimationFrame(stap);
    });
    // scene: layers move with the mouse, or rock by themselves on touch screens
    const fijn = matchMedia("(hover:hover) and (pointer:fine)").matches;
    const beeld = el.querySelector<HTMLElement>(".sh-beeld"), lagen = beeld ? [...beeld.querySelectorAll<HTMLElement>("[data-d]")] : [];
    let mx = 0, my = 0, tx = 0, ty = 0, muis = 0, raf = 0;
    const pm = (e: PointerEvent) => { if (!beeld || e.pointerType !== "mouse") return; const r = beeld.getBoundingClientRect();
      tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width / 1.4))); ty = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height / 1.4))); muis = performance.now(); };
    if (fijn) addEventListener("pointermove", pm);
    const glas = [...el.querySelectorAll<HTMLElement>(".sh-gl")];
    const tik = (t: number) => {
      if (t - muis > 2500) { tx = Math.sin(t / 2300) * .75; ty = Math.cos(t / 3100) * .55; }
      mx += (tx - mx) * .06; my += (ty - my) * .06;
      for (const l of lagen) { const dd = Number(l.dataset.d); l.style.transform = `translate3d(${(mx * dd * 12).toFixed(2)}px,${(my * dd * 9).toFixed(2)}px,0) rotateY(${(mx * dd * 7).toFixed(2)}deg) rotateX(${(-my * dd * 5).toFixed(2)}deg)`; }
      if (!fijn) { const h = innerHeight; for (const k of glas) { const r = k.getBoundingClientRect(); if (r.bottom < 0 || r.top > h) continue; k.style.setProperty("--rx", `${(((r.top + r.height / 2) / h - .5) * -14).toFixed(2)}deg`); } }
      raf = requestAnimationFrame(tik); };
    raf = requestAnimationFrame(tik);
    af.push(() => { cancelAnimationFrame(raf); removeEventListener("pointermove", pm); });
    // cards turn in as they scroll into view
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("sh-in"); io.unobserve(e.target); } }), { threshold: .1 });
    el.querySelectorAll<HTMLElement>(".sh-rv").forEach((x) => { x.classList.add("sh-uit"); io.observe(x); });
    af.push(() => io.disconnect());
    el.querySelectorAll<HTMLElement>(".mh-tegel,.mh-ban,.mh-cijfer,.mh-laatst,.sh-tegel,.sh-glk").forEach((k) => {
      const sterk = k.classList.contains("mh-ban") || k.classList.contains("sh-glk") ? 5 : 9;
      const mv = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const r = k.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        k.classList.add("mh-kantel"); k.style.setProperty("--rx", `${(-y * sterk).toFixed(2)}deg`); k.style.setProperty("--ry", `${(x * sterk).toFixed(2)}deg`);
        k.style.setProperty("--lx", `${((x + .5) * 100).toFixed(1)}%`); k.style.setProperty("--ly", `${((y + .5) * 100).toFixed(1)}%`); };
      const lv = () => { k.classList.remove("mh-kantel"); k.style.setProperty("--rx", "0deg"); k.style.setProperty("--ry", "0deg"); };
      k.addEventListener("pointermove", mv); k.addEventListener("pointerleave", lv);
      af.push(() => { k.removeEventListener("pointermove", mv); k.removeEventListener("pointerleave", lv); });
    });
    return () => af.forEach((f) => f());
  }, [actief]);
  // the site's pastel background behind the whole page while Home is shown
  useEffect(() => { document.documentElement.dataset.sitehome = "1"; return () => { delete document.documentElement.dataset.sitehome; }; }, []);
  const klaar = useMemo(() => werkbak(actief, inst.dagen).filter((t) => t.reden === "indienen").length, [actief, inst.dagen]);
  const d = useMemo(() => {
    const jaar = dezeMaand().slice(0, 4);
    const open = actief.filter((c) => isOpen(c) && !c.uitbesteed);
    const ingediend = actief.filter((c) => statusVan(c) === "ingediend" && !c.uitbesteed);
    const laat = actief.filter((c) => overTermijn(c, inst.dagen)).sort((a, b) => (dagenOpen(b)?.dagen ?? 0) - (dagenOpen(a)?.dagen ?? 0));
    const jaarVan = (c: Claim) => (claimMaand(c) || afgehandeldOp(c) || "").slice(0, 4);
    const ditJaar = actief.filter((c) => jaarVan(c) === jaar);
    const uitL = ditJaar.filter((c) => c.uitbesteed);
    const eigenSom = som(ditJaar.filter((c) => !c.uitbesteed)), uitSom = som(uitL);
    const terug = som(actief.filter((c) => statusVan(c) === "gehonoreerd" && !c.uitbesteed && (afgehandeldOp(c) || claimMaand(c)).slice(0, 4) === jaar));
    const doorl = actief.filter((c) => !c.uitbesteed).map(doorlooptijd).filter((x): x is number => x != null);
    const doorloop = doorl.length ? Math.round(doorl.reduce((a, b) => a + b, 0) / doorl.length) : null;
    const uitOpen = actief.filter((c) => c.uitbesteed && isOpen(c)).length;
    const partners = [...new Set(uitL.map((c) => (c.leverancier || "").trim()).filter(Boolean))].slice(0, 2);
    const gemaakt = (c: Claim) => (c.notities || []).find((n) => /^Claim (aangemaakt|vastgelegd)/.test(n.t))?.d?.slice(0, 10) || c.datum?.slice(0, 10) || (c.periode ? `${c.periode}-01` : "");
    const laatste = [...actief].sort((a, b) => gemaakt(b).localeCompare(gemaakt(a)) || (b.bijgewerkt || "").localeCompare(a.bijgewerkt || ""))[0];
    // extra info for the scene: next deadline, longest at supplier, returned this month, last month
    const maand = dezeMaand();
    const binnen = actief.filter((c) => isOpen(c) && !c.uitbesteed && !overTermijn(c, inst.dagen))
      .map((c) => ({ c, rest: inst.dagen - (dagenOpen(c)?.dagen ?? 0) })).filter((x) => dagenOpen(x.c)).sort((a, b) => a.rest - b.rest);
    const volgende = binnen[0];
    const langst = [...ingediend].map((c) => ({ c, dagen: dagenOpen(c)?.dagen ?? 0 })).sort((a, b) => b.dagen - a.dagen)[0];
    const terugM = actief.filter((c) => statusVan(c) === "gehonoreerd" && !c.uitbesteed && (afgehandeldOp(c) || "").slice(0, 7) === maand);
    const vorige = geclaimdPerMaand(actief).get(vorigeMaand(maand))?.bedrag ?? 0;
    const beslist = actief.filter((c) => !c.uitbesteed && (statusVan(c) === "gehonoreerd" || statusVan(c) === "afgewezen"));
    const honorering = beslist.length ? Math.round((beslist.filter((c) => statusVan(c) === "gehonoreerd").length / beslist.length) * 100) : null;
    return { honorering, volgende, langst, terugMaand: som(terugM), terugMaandN: terugM.length, vorige, jaar, terug, doorloop, open, ingediend, laat, eigenSom, uitSom, uitN: uitL.length, uitOpen, partners, n: actief.length, laatste, laatsteOp: laatste ? gemaakt(laatste) : "" };
  }, [actief, inst.dagen]);
  const gm = geclaimdDezeMaand(actief);
  const uur = new Date().getHours(), groet = uur < 6 ? "Goedenacht" : uur < 12 ? "Goedemorgen" : uur < 18 ? "Goedemiddag" : "Goedenavond";
  const vandaag = new Date(), voornaam = (naam || "").split(" ")[0];
  const eerst: Claim | undefined = d.laat[0];
  const dg = eerst ? dagenOpen(eerst)?.dagen ?? 0 : 0;
  const tegels: Array<{ to?: string; klik?: () => void; ic: string; t: string; n?: number; breed?: boolean }> = [
    magBewerken ? { to: "/nieuw?bron=camera", ic: "scan", t: "LGAR scannen" } : { klik: openPalet, ic: "zoek", t: "Zoeken" },
    { to: "/claims", ic: "claims", t: "Claims", n: d.open.length },
    { to: "/bord", ic: "bord", t: "Flow-bord" },
    { to: "/uitbesteed", ic: "uit", t: "Uitbesteed", n: d.uitOpen },
    { to: "/leveranciers", ic: "lev", t: "Leveranciers" },
    { to: "/formulieren", ic: "form", t: "Formulieren" },
    { to: "/rapportage", ic: "rap", t: "Rapportage" },
    magBewerken ? { to: "/nieuw", ic: "plus", t: "Nieuwe claim" } : { to: "/rapport", ic: "klok", t: "Maandrapport" },
    { to: "/retour", ic: "retour", t: "Retour Wellco", breed: true },
  ];

  return (
    <section className="hd mh sh" ref={wortel} aria-label="Overzicht">
      {d.laatste && (
        <Link to={`/claims/${d.laatste.id}`} className="mh-laatst" aria-label={`Laatst geclaimd: ${titelVan(d.laatste)}`}>
          <small>Laatst geclaimd</small>
          <span className="mh-lv" aria-hidden="true">{levLetters(d.laatste.leverancier)}</span>
          <span className="mh-lt"><b>{titelVan(d.laatste)}</b><span>{[d.laatste.leverancier, d.laatsteOp ? wanneerGeclaimd(d.laatsteOp) : ""].filter(Boolean).join(" · ")}</span></span>
          <span className="mh-bd">{d.laatste.bedrag ? `€ ${heel(Number(d.laatste.bedrag))}` : "—"}</span>
        </Link>
      )}
      <MaandDoel />

      <div className="sh-hero">
        <div className="sh-tekst">
          <span className="sh-chip"><i />{DAGEN[vandaag.getDay()]} {vandaag.toLocaleDateString("nl-NL", { day: "numeric", month: "long" })} · {inst.vestiging || "Vestiging Meppel"}</span>
          <h1>{groet}{voornaam ? `, ${voornaam}.` : "."}<br /><span className="sh-irid">Flow regelt de rest.</span></h1>
          <p className="sh-lead">Deze maand al <b>{euroKort(gm.bedrag)}</b> geclaimd{d.vorige ? <> (vorige maand {euroKort(d.vorige)})</> : null}. {d.open.length} {d.open.length === 1 ? "claim staat" : "claims staan"} open{d.laat.length ? `, ${d.laat.length} over de termijn van ${inst.dagen} dagen` : ` en alles zit binnen de termijn van ${inst.dagen} dagen`}.</p>
          <div className="sh-knoppen">
            {magBewerken ? <Link to="/nieuw?bron=camera" className="sh-btn">LGAR scannen</Link> : <button type="button" className="sh-btn" onClick={openPalet}>Zoeken</button>}
            <Link to="/claims" className="sh-btn sh-lt">Alle {d.n} claims</Link>
          </div>
          <div className="sh-feiten">
            <div><b data-tel={d.terug}>€ {heel(d.terug)}</b><small>teruggehaald {d.jaar}</small></div>
            <div><b>{d.doorloop != null ? `${d.doorloop} dagen` : "—"}</b><small>gemiddelde doorloop</small></div>
            {d.laat.length || d.honorering == null ? <div><b>{d.laat.length}</b><small>over termijn</small></div> : <div><b>{d.honorering}%</b><small>gehonoreerd</small></div>}
          </div>
        </div>
        <div className="sh-beeld" aria-hidden="true">
          <div className="sh-gl sh-vlak" data-d="-.5" />
          <div className="sh-d3 sh-plat-pl" data-d=".5"><div className="sh-plat" /></div>
          <div className="sh-d3 sh-kub-pl" data-d="2"><div className="sh-kubus"><i /><i /><i /><i /><i /><i /></div></div>
          <div className="sh-d3 sh-bolt-pl" data-d="1.4"><span className="sh-bol t" /></div>
          <svg className="sh-stoel" data-d="1" viewBox="0 0 340 300" dangerouslySetInnerHTML={{ __html: STOEL }} />
          <div className="sh-call sh-c1" data-d="2.4">{eerst ? <><b className="sh-rd">● {titelVan(eerst)}</b>{dg - inst.dagen} {dg - inst.dagen === 1 ? "dag" : "dagen"} over termijn</> : d.volgende ? <><b className="sh-gr">● Eerstvolgende termijn</b>{titelVan(d.volgende.c)} · nog {d.volgende.rest} {d.volgende.rest === 1 ? "dag" : "dagen"}</> : <><b className="sh-gr">● Alles op tijd</b>geen claim over termijn</>}</div>
          <div className="sh-call sh-c2" data-d="2.8"><b className="sh-gd">● {d.ingediend.length} bij leverancier</b>€ {heel(som(d.ingediend))} onderweg{d.langst ? ` · langst ${d.langst.dagen} dagen` : ""}</div>
          <div className="sh-call sh-c3" data-d="2.2"><Orb /><span>{klaar ? <><b>Flow: {klaar} klaar om in te dienen</b>dien ze vandaag in, termijn {inst.dagen} dagen</> : d.terugMaand ? <><b>Deze maand € {heel(d.terugMaand)} terug</b>{d.terugMaandN} gehonoreerd · termijn {inst.dagen} dagen bewaakt</> : <><b>Flow: niets in te dienen</b>termijn {inst.dagen} dagen bewaakt</>}</span></div>
          <div className="sh-d3 sh-bol-pl" data-d="3"><span className="sh-bol" /></div>
        </div>
      </div>

      <section className="mh-cijfers mh-top sh-rv" aria-label="Totalen">
        <Link to="/rapportage" className="mh-cijfer">
          <span className="mh-ct"><small>Totaal geclaimd {d.jaar}</small><b data-tel={d.eigenSom + d.uitSom}>€ {heel(d.eigenSom + d.uitSom)}</b><span>eigen € {heel(d.eigenSom)}</span></span>
          <span className="mh-art mh-munten" aria-hidden="true"><i className="mh-st s1" /><i className="mh-st s2" /><i className="mh-st s3" /><i className="mh-munt"><em>€</em></i></span>
        </Link>
        <Link to="/uitbesteed" className="mh-cijfer mh-r">
          <span className="mh-ct"><small>Uitbesteed {d.jaar}</small><b data-tel={d.uitSom}>€ {heel(d.uitSom)}</b><span>{d.uitN} {d.uitN === 1 ? "claim" : "claims"}{d.partners.length ? ` · ${d.partners.join(" & ")}` : ""}</span></span>
          <span className="mh-art mh-wagen" aria-hidden="true"><span className="mh-weg" /><svg className="mh-truck" viewBox="0 0 120 70"><rect x="4" y="10" width="68" height="40" rx="6" fill="#DE3A2E" /><rect x="4" y="10" width="68" height="8" rx="4" fill="#F06B5F" /><path d="M72 22h22l14 14v14H72z" fill="#B8231B" /><path d="M78 27h13l9 9H78z" fill="#CFEFF6" /><text x="38" y="38" textAnchor="middle" fontWeight="800" fontSize="16" fill="#fff">€</text><g className="mh-wiel"><circle cx="24" cy="54" r="10" fill="#151827" /><circle cx="24" cy="54" r="4" fill="#E9E2D2" /><path d="M24 46v16M16 54h16" stroke="#E9E2D2" strokeWidth="1.5" /></g><g className="mh-wiel mh-wiel2"><circle cx="92" cy="54" r="10" fill="#151827" /><circle cx="92" cy="54" r="4" fill="#E9E2D2" /><path d="M92 46v16M84 54h16" stroke="#E9E2D2" strokeWidth="1.5" /></g></svg></span>
        </Link>
        <Link to="/claims" className="mh-cijfer">
          <span className="mh-ct"><small>Geld terug onderweg</small><b data-tel={som(d.ingediend)}>€ {heel(som(d.ingediend))}</b><span>{d.ingediend.length} bij leveranciers</span></span>
          <span className="mh-art mh-terug" aria-hidden="true"><i className="mh-baan" /><i className="mh-munt mh-vlieg"><em>€</em></i><svg className="mh-kluis" viewBox="0 0 70 60"><rect x="4" y="14" width="62" height="42" rx="9" fill="#2F95A9" /><rect x="4" y="14" width="62" height="12" rx="6" fill="#5FC2D4" /><rect x="24" y="8" width="22" height="10" rx="3" fill="#1D6E7E" /><circle cx="35" cy="40" r="8" fill="#fff" /><path d="M31 40l3 3 5-6" stroke="#2F95A9" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
        </Link>
        <Link to="/retour" className="mh-cijfer mh-rt">
          <span className="mh-ct"><small>Stoelen retour naar Wellco</small><b>{retouren ? rtWeg + RETOUR_EERDER : RETOUR_EERDER}</b><span>{rtMaand ? `${rtMaand} deze maand · ` : ""}{RETOUR_EERDER} eerder zonder framenummer</span></span>
          <span className="mh-art mh-retour" aria-hidden="true"><svg viewBox="0 0 120 90">
            <path className="mh-rt-pijl" d="M96 30a34 34 0 1 0 4 34" fill="none" stroke="#5FC6CC" strokeWidth="6" strokeLinecap="round" strokeDasharray="6 9" />
            <path className="mh-rt-pijl" d="M104 18l-6 16-15-7z" fill="#5FC6CC" />
            <g className="mh-rt-doos">
              <path d="M30 46l30-12 30 12-30 12z" fill="#E8C48E" />
              <path d="M30 46v26l30 12V58z" fill="#C99A5B" />
              <path d="M90 46v26L60 84V58z" fill="#B5864A" />
              <path d="M45 40l30 12" stroke="#fff" strokeWidth="3" opacity=".7" />
              <g transform="translate(47 4)" stroke="#3E4A63" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="7" y="0" width="13" height="14" rx="4" fill="#5FC6CC" />
                <path d="M13.5 14v4" fill="none" />
                <rect x="1" y="18" width="25" height="6" rx="3" fill="#F6CDD2" />
                <path d="M13.5 24v8M5 34h17" fill="none" />
              </g>
            </g>
            <g className="mh-rt-vink"><circle cx="96" cy="74" r="11" fill="#1E9A5A" /><path d="M91 74l3.5 3.5 6-7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
          </svg></span>
        </Link>
      </section>


      <div className="mh-grootvak sh-rv">
        <article className="hd-kaart hd-in aan mh-groot">
          <div className="hd-beeld" aria-hidden="true">
            <svg viewBox="0 0 600 300" preserveAspectRatio="xMidYMid slice">
              <rect width="600" height="300" fill="#EFE7DC" />
              <g className="hd-px hd-px1"><rect x="0" y="0" width="190" height="300" fill="#DCE9EE" /><rect x="20" y="30" width="150" height="170" fill="#F6FAFB" stroke="#C7D7DD" strokeWidth="6" /><path d="M95 30v170M20 115h150" stroke="#C7D7DD" strokeWidth="5" /></g>
              <rect x="0" y="230" width="600" height="70" fill="#C99B6B" />
              <g className="hd-px hd-px2"><rect x="210" y="150" width="200" height="90" rx="22" fill="#B87A4B" /><rect x="225" y="120" width="170" height="50" rx="18" fill="#C98C5C" /><circle cx="250" cy="150" r="20" fill="#F2B33D" /></g>
              <g className="hd-px hd-px3"><g transform="translate(436 86) scale(0.72)" strokeLinecap="round" strokeLinejoin="round">
                {/* Vela-style chair: backrest, seat, armrests, central column, five castors, lever */}
                <ellipse cx="95" cy="206" rx="86" ry="7" fill="rgba(0,0,0,.13)" />
                <rect x="66" y="40" width="9" height="50" rx="3" fill="#1F1F24" />
                <rect x="46" y="-6" width="70" height="66" rx="24" fill="#3B3835" /><rect x="54" y="0" width="54" height="14" rx="7" fill="#4B4743" />
                <path d="M38 88V60" stroke="#1F1F24" strokeWidth="6" /><rect x="18" y="52" width="44" height="10" rx="5" fill="#1F1F24" />
                <rect x="72" y="104" width="44" height="14" rx="4" fill="#1F1F24" />
                <rect x="36" y="80" width="122" height="28" rx="14" fill="#3B3835" /><rect x="44" y="82" width="106" height="9" rx="4.5" fill="#4B4743" />
                <path d="M152 84V56" stroke="#1F1F24" strokeWidth="6" /><rect x="134" y="48" width="46" height="10" rx="5" fill="#1F1F24" />
                <rect x="80" y="114" width="28" height="22" rx="4" fill="#1F1F24" /><rect x="84" y="134" width="20" height="44" rx="4" fill="#2A2A30" />
                <g fill="none" stroke="#1F1F24" strokeWidth="9"><path d="M94 176L28 190" /><path d="M94 176L164 188" /><path d="M94 176L52 164" /><path d="M94 176L142 162" /><path d="M94 176L98 196" /></g>
                {[[28, 196], [164, 194], [52, 170], [142, 168], [98, 202]].map(([x, y]) => <g key={`${x}`}><circle cx={x} cy={y} r="8" fill="#2A2A30" /><circle cx={x} cy={y} r="3" fill="#7A7D88" /></g>)}
                <path d="M30 184C12 160 10 120 4 80" fill="none" stroke="#1F1F24" strokeWidth="4" /><circle cx="4" cy="74" r="7" fill="#1F1F24" />
              </g></g>
              <g className="hd-px hd-px4"><path d="M560 40c-30 10-40 40-30 70 20-10 35-40 30-70zM540 30c-25 0-45 20-50 45 25 0 45-20 50-45z" fill="#4FA56C" /></g>
            </svg>
          </div>
          <Bloem><b className="hd-bl-b">{euroKort(gm.bedrag)}</b>deze maand</Bloem>
          <div className="hd-t">
            <span className="hd-ey">Garantie · {dezeMaand().slice(0, 4)}</span>
            <h2>Claims<i>.</i></h2>
            <div className="hd-tag">Wat kapot gaat, <em>komt terug.</em></div>
            <p>Scan een LGAR-bon, dien de claim in bij de leverancier en ClaimFlow bewaakt de termijn van {inst.dagen} dagen. Deze maand al <b>{euroKort(gm.bedrag)}</b> geclaimd.</p>
            <Link to="/claims" className="hd-pil">Bekijk alle {d.n} claims <span aria-hidden="true">→</span></Link>
            <div className="hd-kpi">
              <span><b className="hd-goud" data-tel={d.terug} data-voor="€ ">€ {heel(d.terug)}</b><small>teruggehaald dit jaar</small></span>
              <span><b className="hd-goud">{d.doorloop != null ? `${d.doorloop} d` : "—"}</b><small>gemiddelde doorloop</small></span>
              <span><b className="hd-goud">{d.laat.length}</b><small>over termijn</small></span>
            </div>
          </div>
        </article>
      </div>

      <div className="mh-banners sh-rv">
        <Link to={magBewerken ? "/nieuw?bron=camera" : "/claims"} className="mh-ban mh-teal">
          <div className="mh-paneel">
            <h2>Een LGAR-bon?<big>Scan hem.</big></h2>
            <p>De velden vullen zichzelf in.</p>
            <span className="mh-pil mh-pil-wit">LGAR inlezen</span>
          </div>
          <div className="mh-beeld mh-bonbeeld" aria-hidden="true"><svg viewBox="0 0 160 200"><g className="hd-bon"><rect x="15" y="10" width="130" height="176" rx="10" fill="#FBFAF6" stroke="#E2DED4" strokeWidth="2" /><text x="30" y="40" fontWeight="800" fontSize="14" fill="#C8281F">LGAR-bon</text>
            <g fill="#DCD9CF"><rect x="30" y="56" width="100" height="7" rx="3" /><rect x="30" y="74" width="80" height="7" rx="3" /><rect x="30" y="92" width="95" height="7" rx="3" /><rect x="30" y="110" width="70" height="7" rx="3" /></g>
            <text x="30" y="158" fontWeight="800" fontSize="18" fill="#151827">€ 780,00</text><rect className="hd-scan" x="22" y="54" width="116" height="3" fill="#55B8CC" /></g></svg></div>
        </Link>
        {eerst ? (
          <Link to={`/claims/${eerst.id}`} className="mh-ban mh-rood">
            <div className="mh-paneel">
              <h2>Nu doen?</h2>
              <p>{titelVan(eerst)} staat {dg - inst.dagen} {dg - inst.dagen === 1 ? "dag" : "dagen"} over de termijn. Vraag het na bij VAM.</p>
              <span className="mh-meld">Open de claim <span aria-hidden="true">→</span></span>
            </div>
            <div className="mh-beeld" aria-hidden="true"><div className="mh-kaartje"><small>{eerst.leverancier || "Leverancier"}{eerst.bedrag ? ` · € ${heel(Number(eerst.bedrag))}` : ""}</small><b>{titelVan(eerst)}</b><div className="mh-balk"><i /></div><em>{dg} van {inst.dagen} dagen</em></div></div>
          </Link>
        ) : (
          <Link to="/claims" className="mh-ban mh-rood">
            <div className="mh-paneel">
              <h2>Alles op tijd.</h2>
              <p>Geen claims over de termijn van {inst.dagen} dagen.</p>
              <span className="mh-meld">Bekijk de claims <span aria-hidden="true">→</span></span>
            </div>
            <div className="mh-beeld" aria-hidden="true"><div className="mh-kaartje"><small>Termijnen</small><b>Alles op schema</b><div className="mh-balk mh-balk-ok"><i /></div><em>{d.open.length} open {d.open.length === 1 ? "claim" : "claims"}</em></div></div>
          </Link>
        )}
      </div>

      <h2 className="sh-h2 sh-rv">Direct <span className="sh-irid">naar</span></h2>
      <nav className="sh-tegels" aria-label="Direct naar">
        {tegels.map((g) => {
          const inh = <><span className="sh-ic" style={{ background: TEGEL_KLEUR[g.ic] }}>{TEGEL_ICOON[g.ic]}</span><b>{g.t}</b><small>{TEGEL_SUB[g.ic]}</small>{g.n ? <span className="sh-n">{g.n}</span> : null}</>;
          return g.to ? <Link key={g.t} to={g.to} className={`sh-tegel sh-gl sh-rv${g.breed ? " sh-tegel-breed" : ""}`}>{inh}</Link> : <button key={g.t} type="button" onClick={g.klik} className="sh-tegel sh-gl sh-rv">{inh}</button>;
        })}
      </nav>

      <div className="sh-slot sh-gl sh-glk sh-rv">
        <Orb banen />
        <div><h2>Met de juiste claims haal je <span className="sh-irid">elk onderdeel</span> terug.</h2><p>Flow kijkt elke dag naar alle claims en zegt wat je nu het beste kunt doen.</p></div>
        <Link to="/claims" className="sh-btn">Bekijk alle {d.n} claims →</Link>
      </div>
    </section>
  );
}
