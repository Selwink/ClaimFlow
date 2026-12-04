import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Claim } from "../lib/types";
import { useStore } from "../state/Store";
import { afgehandeldOp, dagenOpen, doorlooptijd, isOpen, levLetters, overTermijn, som, statusVan, titelVan } from "../lib/claims";
import { dezeMaand, euroKort } from "../lib/format";
import "../styles/mphome.css";
import { claimMaand, geclaimdDezeMaand } from "../lib/team";
import { IllKlok } from "./HomeIll";
import { openPalet } from "./Palet";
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
  klok: <svg viewBox="0 0 90 62" fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="45" cy="31" r="25" /><path d="M45 16v15l10 7" /></svg>,
};

/** Home in the Medipoint style with a premium finish: last claim, greeting, two banners, red "Direct naar" tiles, totals. */
export function HuisDash() {
  const { actief, inst, naam, magBewerken } = useStore();
  const wortel = useRef<HTMLElement>(null);
  // 3D: tiles, banners and cards tilt toward the mouse, with a moving light spot
  useEffect(() => {
    const el = wortel.current; if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const af: Array<() => void> = [];
    el.querySelectorAll<HTMLElement>("[data-tel]").forEach((b) => {
      const n = Number(b.dataset.tel); if (!n) return; const t0 = performance.now();
      const stap = (nu: number) => { const p = Math.min(1, (nu - t0) / 1400), e = 1 - Math.pow(1 - p, 4); b.textContent = `€ ${heel(n * e)}`; if (p < 1) requestAnimationFrame(stap); };
      requestAnimationFrame(stap);
    });
    el.querySelectorAll<HTMLElement>(".mh-tegel,.mh-ban,.mh-cijfer,.mh-laatst").forEach((k) => {
      const sterk = k.classList.contains("mh-ban") ? 5 : 8;
      const mv = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const r = k.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        k.classList.add("mh-kantel"); k.style.setProperty("--rx", `${(-y * sterk).toFixed(2)}deg`); k.style.setProperty("--ry", `${(x * sterk).toFixed(2)}deg`);
        k.style.setProperty("--lx", `${((x + .5) * 100).toFixed(1)}%`); k.style.setProperty("--ly", `${((y + .5) * 100).toFixed(1)}%`); };
      const lv = () => { k.classList.remove("mh-kantel"); k.style.setProperty("--rx", "0deg"); k.style.setProperty("--ry", "0deg"); };
      k.addEventListener("pointermove", mv); k.addEventListener("pointerleave", lv);
      af.push(() => { k.removeEventListener("pointermove", mv); k.removeEventListener("pointerleave", lv); });
    });
    return () => af.forEach((f) => f());
  }, [actief]);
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
    return { jaar, terug, doorloop, open, ingediend, laat, eigenSom, uitSom, uitN: uitL.length, uitOpen, partners, n: actief.length, laatste, laatsteOp: laatste ? gemaakt(laatste) : "" };
  }, [actief, inst.dagen]);
  const gm = geclaimdDezeMaand(actief);
  const uur = new Date().getHours(), groet = uur < 6 ? "Goedenacht" : uur < 12 ? "Goedemorgen" : uur < 18 ? "Goedemiddag" : "Goedenavond";
  const vandaag = new Date(), voornaam = (naam || "").split(" ")[0];
  const eerst: Claim | undefined = d.laat[0];
  const dg = eerst ? dagenOpen(eerst)?.dagen ?? 0 : 0;
  const tegels: Array<{ to?: string; klik?: () => void; ic: string; t: string; n?: number }> = [
    magBewerken ? { to: "/nieuw?bron=camera", ic: "scan", t: "LGAR scannen" } : { klik: openPalet, ic: "zoek", t: "Zoeken" },
    { to: "/claims", ic: "claims", t: "Claims", n: d.open.length },
    { to: "/bord", ic: "bord", t: "Flow-bord" },
    { to: "/uitbesteed", ic: "uit", t: "Uitbesteed", n: d.uitOpen },
    { to: "/leveranciers", ic: "lev", t: "Leveranciers" },
    { to: "/formulieren", ic: "form", t: "Formulieren" },
    { to: "/rapportage", ic: "rap", t: "Rapportage" },
    magBewerken ? { to: "/nieuw", ic: "plus", t: "Nieuwe claim" } : { to: "/rapport", ic: "klok", t: "Maandrapport" },
  ];

  return (
    <section className="hd mh" ref={wortel} aria-label="Overzicht">
      {d.laatste && (
        <Link to={`/claims/${d.laatste.id}`} className="mh-laatst" aria-label={`Laatst geclaimd: ${titelVan(d.laatste)}`}>
          <small>Laatst geclaimd</small>
          <span className="mh-lv" aria-hidden="true">{levLetters(d.laatste.leverancier)}</span>
          <span className="mh-lt"><b>{titelVan(d.laatste)}</b><span>{[d.laatste.leverancier, d.laatsteOp ? wanneerGeclaimd(d.laatsteOp) : ""].filter(Boolean).join(" · ")}</span></span>
          <span className="mh-bd">{d.laatste.bedrag ? `€ ${heel(Number(d.laatste.bedrag))}` : "—"}</span>
        </Link>
      )}

      <section className="mh-cijfers mh-top" aria-label="Totalen">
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
      </section>


      <div className="mh-groet">
        <p>{DAGEN[vandaag.getDay()]} {vandaag.toLocaleDateString("nl-NL", { day: "numeric", month: "long" })} · {inst.vestiging || "Vestiging Meppel"}</p>
        <h1>{groet}{voornaam ? <>, <em>{voornaam}.</em></> : "."}</h1>
      </div>

      <div className="mh-grootvak">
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
              <span><b className="hd-goud" data-tel={d.laat.length}>{d.laat.length}</b><small>over termijn</small></span>
            </div>
          </div>
        </article>
      </div>

      <div className="mh-banners">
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

      <h2 className="mh-kop2">Direct naar</h2>
      <nav className="mh-direct" aria-label="Direct naar">
        {tegels.map((g) => {
          const inh = <>{TEGEL_ICOON[g.ic]}<span className="mh-tt">{g.t}</span>{g.n ? <span className="mh-n">{g.n}</span> : null}<span className="mh-pijl" aria-hidden="true" /></>;
          return g.to ? <Link key={g.t} to={g.to} className="mh-tegel">{inh}</Link> : <button key={g.t} type="button" onClick={g.klik} className="mh-tegel">{inh}</button>;
        })}
      </nav>


      <p className="mh-slogan">Met de juiste claims haal je <em>elk onderdeel</em> terug.</p>
      <div className="mh-onder"><Link to="/claims" className="mh-pil mh-pil-donker">Bekijk alle {d.n} claims <span aria-hidden="true">→</span></Link></div>
    </section>
  );
}
