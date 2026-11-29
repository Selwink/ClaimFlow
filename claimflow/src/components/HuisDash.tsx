import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import type { Claim } from "../lib/types";
import { STATUS_LABEL } from "../lib/types";
import { useStore } from "../state/Store";
import { afgehandeldOp, dagenOpen, doorlooptijd, isOpen, levKleur, levLetters, overTermijn, som, statusVan, titelVan } from "../lib/claims";
import { dezeMaand, euroKort } from "../lib/format";
import { claimMaand, geclaimdDezeMaand } from "../lib/team";
import { Icon } from "./Icon";
import { openPalet } from "./Palet";
import { metRegel } from "../lib/claims";
import { wachtOpVam } from "../lib/vam";
import { laterDatum, laterTekst, NAGEBELD, VAM_GEVRAAGD, werkbak, type Taak } from "../lib/werkbak";

/** "Nu doen": one task at a time with the button that does it; after doing it the next task slides in. */
/** Flow at the top of Home: the living orb with today's real numbers. */
function FlowHero() {
  const { actief, inst } = useStore();
  const d = useMemo(() => {
    const taken = werkbak(actief, inst.dagen).filter((t) => t.bak !== "wacht");
    const vam = actief.filter(wachtOpVam).length;
    const onderweg = actief.filter((c) => isOpen(c) && statusVan(c) === "ingediend" && !c.uitbesteed);
    return { taken: taken.length, nu: taken.filter((t) => t.bak === "nu").length, vam, bedrag: som(onderweg), n: onderweg.length };
  }, [actief, inst.dagen]);
  const kop = d.taken ? `${d.taken} ${d.taken === 1 ? "ding" : "dingen"} voor vandaag` : "Alles staat op schema";
  return (
    <div className="fh hd-in" data-s="uit">
      <span className="fh-orb" aria-hidden="true"><i className="fh-ring" /><i className="fh-ring b" /><i className="fh-r" /><i className="fh-k" /></span>
      <div className="fh-t">
        <span className="fh-ey">Flow · vandaag</span>
        <b>{kop}{d.vam ? <>, <em>{d.vam} {d.vam === 1 ? "wacht" : "wachten"} op VAM</em></> : null}</b>
        <small>{d.n ? <>{euroKort(d.bedrag)} onderweg bij leveranciers ({d.n} {d.n === 1 ? "claim" : "claims"})</> : "Geen claims onderweg"}{d.nu ? ` · ${d.nu} met voorrang` : ""}</small>
      </div>
      <Link to={d.vam && !d.taken ? "/claims?tab=vam" : "/claims"} className="fh-k-link">{d.taken ? "Bekijk" : d.vam ? "Wacht op VAM" : "Claims"} →</Link>
    </div>
  );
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
    : t.reden === "stil" ? `${titelVan(c)}: leverancier nabellen`
    : `${titelVan(c)}: termijn bijna om`;
  const sub = `${c.leverancier || "Leverancier"}${c.bedrag ? ` · € ${heel(Number(c.bedrag))}` : ""} · ${t.tekst}`;
  const hoofd = !magBewerken ? <Link to={`/claims/${c.id}`} className="hd-nu-k">Open claim →</Link>
    : t.reden === "termijn" ? <button type="button" className="hd-nu-k" disabled={bezig} onClick={() => void notitie(VAM_GEVRAAGD, "VAM gevraagd: claim staat bij Wacht")}>✓ VAM gevraagd</button>
    : t.reden === "indienen" ? <button type="button" className="hd-nu-k" disabled={bezig} onClick={() => void doe(() => zetStatus([c.id], "ingediend"))}>→ Dien in</button>
    : t.reden === "inkoop" ? <Link to={`/claims/${c.id}/bewerken`} className="hd-nu-k">Aanvullen →</Link>
    : t.reden === "stil" ? <button type="button" className="hd-nu-k" disabled={bezig} onClick={() => void notitie(NAGEBELD, `${c.leverancier || "Leverancier"} nagebeld over ${titelVan(c)}`)}>☎ Nagebeld</button>
    : <Link to={`/claims/${c.id}`} className="hd-nu-k">Open claim →</Link>;
  return (
    <div className={`hd-nu hd-nu-${kl} hd-in aan hd-nu-taak`} data-s="uit" key={`${c.id}-${anim}`}>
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
const ST_KLEUR: Record<string, [string, string]> = { nieuw: ["#F7D4DB", "#7A1E2C"], ingediend: ["#F2B33D", "#3A2A04"], gehonoreerd: ["#55B8CC", "#062F38"], afgewezen: ["#D9DAE0", "#3A3C44"] };

function Bloem({ children }: { children: React.ReactNode }) {
  return (
    <div className="hd-bloem" aria-hidden="true">
      <svg viewBox="0 0 100 100">{BLOEM.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="14" fill="#DA2F24" />)}<circle cx="50" cy="50" r="36" fill="#DA2F24" /></svg>
      <span>{children}</span>
    </div>
  );
}

/** Home in the Medipoint house style ("Huisstijl" appearance): white cards, colour stripe, flower badge, with 3D and scroll motion. */
export function HuisDash() {
  const { actief, inst, naam, magBewerken } = useStore();
  const wortel = useRef<HTMLElement>(null);
  const d = useMemo(() => {
    const jaar = dezeMaand().slice(0, 4);
    const nu = Date.now(), week = 7 * 86400000;
    const open = actief.filter((c) => isOpen(c) && !c.uitbesteed);
    const scans = actief.filter((c) => (c.notities || []).some((n) => n.t.startsWith("Claim vastgelegd uit") && nu - Date.parse(n.d) < week)).length;
    const ingediend = actief.filter((c) => statusVan(c) === "ingediend" && !c.uitbesteed);
    const terug = som(actief.filter((c) => statusVan(c) === "gehonoreerd" && !c.uitbesteed && (afgehandeldOp(c) || claimMaand(c)).slice(0, 4) === jaar));
    const geh = actief.filter((c) => statusVan(c) === "gehonoreerd").length, afg = actief.filter((c) => statusVan(c) === "afgewezen").length;
    const doorl = actief.filter((c) => !c.uitbesteed).map(doorlooptijd).filter((x): x is number => x != null);
    const laat = actief.filter((c) => overTermijn(c, inst.dagen)).sort((a, b) => (dagenOpen(b)?.dagen ?? 0) - (dagenOpen(a)?.dagen ?? 0));
    const jaarVan = (c: Claim) => (claimMaand(c) || afgehandeldOp(c) || "").slice(0, 4);
    const ditJaar = actief.filter((c) => jaarVan(c) === jaar);
    const uitL = ditJaar.filter((c) => c.uitbesteed);
    const eigenSom = som(ditJaar.filter((c) => !c.uitbesteed)), uitSom = som(uitL);
    const partners = [...new Set(uitL.map((c) => (c.leverancier || "").trim()).filter(Boolean))].slice(0, 2);
    const laatste = [...actief].sort((a, b) => (b.bijgewerkt || b.datum || "").localeCompare(a.bijgewerkt || a.datum || "")).slice(0, 5);
    return {
      open, scans, ingediend, terug, laat, laatste, n: actief.length, jaar, nJaar: ditJaar.length, eigenSom, uitSom, uitN: uitL.length, partners,
      graad: geh + afg ? Math.round((geh / (geh + afg)) * 100) : null,
      doorloop: doorl.length ? Math.round(doorl.reduce((a, b) => a + b, 0) / doorl.length) : null,
    };
  }, [actief, inst.dagen]);
  const gm = geclaimdDezeMaand(actief);
  const uur = new Date().getHours(), groet = uur < 6 ? "Goedenacht" : uur < 12 ? "Goedemorgen" : uur < 18 ? "Goedemiddag" : "Goedenavond";
  const vandaag = new Date(), voornaam = (naam || "").split(" ")[0];
  const eerst: Claim | undefined = d.laat[0];
  const dg = (c: Claim) => dagenOpen(c)?.dagen ?? null;

  // motion: entrance, count-up, scroll-linked 3D, mouse tilt and depth
  useEffect(() => {
    const el = wortel.current; if (!el) return;
    const stil = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tm: number[] = [];
    el.querySelectorAll<HTMLElement>(".hd-in").forEach((x, i) => tm.push(window.setTimeout(() => x.classList.add("aan"), stil ? 0 : 80 + i * 90)));
    el.querySelectorAll<HTMLElement>("[data-tel]").forEach((b) => {
      const n = Number(b.dataset.tel), voor = b.dataset.voor || "", na = b.dataset.na || "";
      if (stil || !n) { b.textContent = voor + heel(n) + na; return; }
      const t0 = performance.now();
      const stap = (nu: number) => { const p = Math.min(1, (nu - t0) / 1400), e = 1 - Math.pow(1 - p, 4); b.textContent = voor + heel(n * e) + na; if (p < 1) requestAnimationFrame(stap); };
      requestAnimationFrame(stap);
    });
    const ringen = [...el.querySelectorAll<HTMLElement>(".hd-ring")];
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; const t = e.target as HTMLElement;
      t.classList.add("aan"); t.querySelectorAll<HTMLElement>(".hd-ring").forEach((r) => r.style.setProperty("--p", r.dataset.p || "0%")); io.unobserve(t); }), { threshold: .2 });
    el.querySelectorAll(".hd-reis,.hd-ban,.hd-lijst").forEach((x) => io.observe(x));
    ringen.forEach((r) => r.style.setProperty("--p", "0%"));
    const scrollEls = [...el.querySelectorAll<HTMLElement>("[data-s]")];
    let raf = 0;
    const tik = () => {
      raf = 0; const H = innerHeight;
      scrollEls.forEach((x) => { const r = x.getBoundingClientRect();
        const p = x.dataset.s === "uit" ? Math.min(0, Math.max(-1, (r.top - 120) / H * 1.6)) : Math.max(-1, Math.min(1, (r.top + Math.min(r.height * .15, 120) - H * .9) / (H * .35)));
        x.style.setProperty("--sp", (stil ? 0 : p).toFixed(3)); });
    };
    const opScroll = () => { if (!raf) raf = requestAnimationFrame(tik); };
    addEventListener("scroll", opScroll, { passive: true }); addEventListener("resize", opScroll); tik();
    // tilt and depth (mouse only)
    const kantel = [...el.querySelectorAll<HTMLElement>(".hd-kaart,.hd-ban")];
    const af: Array<() => void> = [];
    kantel.forEach((k) => {
      const lagen = [...k.querySelectorAll<SVGGElement>(".hd-px")];
      const mv = (e: PointerEvent) => { if (e.pointerType !== "mouse" || stil) return; const r = k.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        k.classList.add("kant"); k.style.setProperty("--rx", `${-y * 5}deg`); k.style.setProperty("--ry", `${x * 6}deg`);
        k.style.setProperty("--mx", `${(x + .5) * 100}%`); k.style.setProperty("--my", `${(y + .5) * 100}%`);
        lagen.forEach((l, i) => { l.style.setProperty("--lx", `${-x * (i + 1) * 7}px`); l.style.setProperty("--ly", `${-y * (i + 1) * 4}px`); }); };
      const lv = () => { k.classList.remove("kant"); k.style.setProperty("--rx", "0deg"); k.style.setProperty("--ry", "0deg"); lagen.forEach((l) => { l.style.setProperty("--lx", "0px"); l.style.setProperty("--ly", "0px"); }); };
      k.addEventListener("pointermove", mv); k.addEventListener("pointerleave", lv);
      af.push(() => { k.removeEventListener("pointermove", mv); k.removeEventListener("pointerleave", lv); });
    });
    return () => { tm.forEach(clearTimeout); io.disconnect(); removeEventListener("scroll", opScroll); removeEventListener("resize", opScroll); if (raf) cancelAnimationFrame(raf); af.forEach((f) => f()); };
  }, [d]);

  return (
    <section className="hd" ref={wortel} aria-label="Overzicht">
      <div className="hd-groet hd-in" data-s="uit">
        <div>
          <span className="hd-ey">{DAGEN[vandaag.getDay()]} {vandaag.toLocaleDateString("nl-NL", { day: "numeric", month: "long" })} · {inst.vestiging || "Vestiging Meppel"}</span>
          <h1>{groet}{voornaam ? <>, <em>{voornaam}.</em></> : "."}</h1>
        </div>
        <div className="hd-snel">
          <Link to="/claims"><small>Open</small><b data-tel={d.open.length}>{d.open.length}</b></Link>
          <Link to="/claims"><small>Onderweg</small><b className="hd-goud" data-tel={som(d.ingediend)} data-voor="€ ">€ {heel(som(d.ingediend))}</b></Link>
          <Link to="/leveranciers"><small>Honorering</small><b className="hd-goud" data-tel={d.graad ?? 0} data-na="%">{d.graad ?? 0}%</b></Link>
        </div>
      </div>

      <FlowHero />

      <div className="hd-tot hd-in" data-s="uit">
        <Link to="/rapportage" className="hd-tt hd-tt-tot">
          <span className="hd-ey">Totaal geclaimd · {d.jaar}</span>
          <b className="hd-groot" data-tel={d.eigenSom + d.uitSom} data-voor="€ ">€ {heel(d.eigenSom + d.uitSom)}</b>
          <span className="hd-split" aria-hidden="true"><i style={{ flex: d.eigenSom || 0.001 }} /><i style={{ flex: d.uitSom || 0.001 }} /></span>
          <small><b>{d.nJaar}</b> {d.nJaar === 1 ? "claim" : "claims"} · eigen € {heel(d.eigenSom)} · uitbesteed € {heel(d.uitSom)}</small>
        </Link>
        <Link to="/uitbesteed" className="hd-tt hd-tt-uit">
          <span className="hd-ey">Uitbesteed · {d.jaar}</span>
          <b className="hd-groot" data-tel={d.uitSom} data-voor="€ ">€ {heel(d.uitSom)}</b>
          <small><b>{d.uitN}</b> {d.uitN === 1 ? "claim" : "claims"}{d.partners.length ? <span className="hd-partners"> · {d.partners.join(" & ")}</span> : ""} · {d.eigenSom + d.uitSom ? Math.round((d.uitSom / (d.eigenSom + d.uitSom)) * 100) : 0}% van het totaal</small>
          <span className="hd-uitpil">Leverancier pakt dit zelf op</span>
        </Link>
      </div>

      <NuDoen />

      <div className="hd-reis hd-in" data-s="uit" aria-label="De reis van je claims">
        <div className="hd-stap ok"><i>✓</i><span><b>Scan</b><small>{d.scans} {d.scans === 1 ? "bon" : "bonnen"} deze week</small></span></div>
        <div className="hd-stap ok"><i>✓</i><span><b>Ingediend</b><small>{d.ingediend.length} bij leveranciers</small></span></div>
        <div className="hd-stap nu"><i>3</i><span><b>Geld terug</b><small>{euroKort(som(d.ingediend))} onderweg</small></span></div>
      </div>

      <div className="hd-raster">
        <article className="hd-kaart hd-in" data-s="">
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

        <Link to={magBewerken ? "/nieuw?bron=camera" : "/claims"} className="hd-ban teal hd-in" data-s="">
          <div className="hd-tx"><h3>Een LGAR-bon?<b>Scan hem.</b></h3><small>De velden vullen zichzelf in.</small><span className="hd-k">LGAR inlezen</span></div>
          <div className="hd-pl" aria-hidden="true"><svg viewBox="0 0 300 220" preserveAspectRatio="xMidYMid slice"><rect width="300" height="220" fill="#EDE6DD" />
            <g className="hd-bon"><rect x="95" y="24" width="130" height="170" rx="8" fill="#FBFAF6" stroke="#E2DED4" strokeWidth="2" /><text x="109" y="52" fontFamily="Fira Sans" fontWeight="800" fontSize="13" fill="#DA2F24">LGAR-bon</text>
              <g fill="#DCD9CF"><rect x="109" y="68" width="100" height="7" rx="3" /><rect x="109" y="86" width="80" height="7" rx="3" /><rect x="109" y="104" width="95" height="7" rx="3" /><rect x="109" y="122" width="70" height="7" rx="3" /></g>
              <text x="109" y="164" fontFamily="Fira Sans" fontWeight="800" fontSize="16" fill="#1B1B1F">€ 780,00</text><rect className="hd-scan" x="101" y="66" width="118" height="3" fill="#55B8CC" /></g></svg></div>
        </Link>

        {eerst ? (
          <Link to={`/claims/${eerst.id}`} className="hd-ban rood hd-in" data-s="">
            <div className="hd-tx"><h3>Over termijn?</h3><small>{titelVan(eerst)} · {eerst.leverancier || "—"}<br />{(dg(eerst) ?? 0) - inst.dagen} dagen over de {inst.dagen}</small><span className="hd-k hd-k-link">Bekijk claim →</span></div>
            <div className="hd-pl donker" aria-hidden="true"><svg viewBox="0 0 300 220"><rect width="300" height="220" fill="#2E2A2B" /><circle cx="150" cy="110" r="70" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="16" />
              <circle className="hd-tring" cx="150" cy="110" r="70" fill="none" stroke="#F2B33D" strokeWidth="16" strokeDasharray="440" transform="rotate(-90 150 110)" />
              <text x="150" y="122" textAnchor="middle" fontFamily="Fira Sans" fontWeight="900" fontSize="38" fill="#fff">{dg(eerst) ?? 0} d</text></svg></div>
          </Link>
        ) : (
          <Link to="/rapportage" className="hd-ban navy hd-in" data-s="">
            <div className="hd-tx"><h3>Alles op tijd.</h3><small>Geen claims over de termijn.<br />Deze maand {euroKort(gm.bedrag)} geclaimd.</small><span className="hd-k hd-k-link">Rapportage →</span></div>
            <div className="hd-pl donker" aria-hidden="true"><svg viewBox="0 0 300 220"><rect width="300" height="220" fill="#2E2A2B" /><circle cx="150" cy="110" r="70" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="16" />
              <circle className="hd-tring" cx="150" cy="110" r="70" fill="none" stroke="#55B8CC" strokeWidth="16" strokeDasharray="440" transform="rotate(-90 150 110)" />
              <text x="150" y="124" textAnchor="middle" fontFamily="Fira Sans" fontWeight="900" fontSize="40" fill="#fff">✓</text></svg></div>
          </Link>
        )}

        <h4 className="hd-sk hd-in"><span className="hd-ey">Snel</span>Direct naar</h4>
        <nav className="hd-direct" aria-label="Direct naar">
          {magBewerken && <Link to="/nieuw" className="hd-in" data-s="" style={{ "--a": "linear-gradient(160deg,#E2453A,#B4241B)" } as CSSProperties}><Icon naam="plus" maat={26} />Nieuwe claim<span className="hd-pijl">→</span></Link>}
          <Link to="/bord" className="hd-in" data-s="" style={{ "--a": "linear-gradient(160deg,#5DBFD2,#3A97AD)" } as CSSProperties}><Icon naam="bord" maat={26} />Flow-bord<span className="hd-pijl">→</span></Link>
          <Link to="/leveranciers" className="hd-in" data-s="" style={{ "--a": "linear-gradient(160deg,#4D5874,#2C3449)" } as CSSProperties}><Icon naam="fabriek" maat={26} />Leveranciers<span className="hd-pijl">→</span></Link>
          <Link to="/rapportage" className="hd-in" data-s="" style={{ "--a": "linear-gradient(160deg,#F3BE52,#D99A1E)" } as CSSProperties}><Icon naam="grafiek" maat={26} />Rapportage<span className="hd-pijl">→</span></Link>
          {!magBewerken && <button type="button" onClick={openPalet} className="hd-in" data-s="" style={{ "--a": "linear-gradient(160deg,#E2453A,#B4241B)" } as CSSProperties}><Icon naam="zoek" maat={26} />Zoeken<span className="hd-pijl">→</span></button>}
        </nav>

        <section className="hd-lijst hd-in" data-s="">
          <div className="hd-lk"><b>Laatste claims</b><Link to="/claims">Alle {d.n} →</Link></div>
          <div className="hd-kol" aria-hidden="true"><span /><span>Claim</span><span>Termijn · status · bedrag</span></div>
          {d.laatste.map((c) => {
            const st = statusVan(c), te = overTermijn(c, inst.dagen), dagen = dg(c), open = isOpen(c);
            const [bg, fg] = te ? ["#DA2F24", "#fff"] : ST_KLEUR[st] || ST_KLEUR.afgewezen;
            const p = open && dagen != null ? Math.min(100, (dagen / inst.dagen) * 100) : 100;
            const rk = te ? "#DA2F24" : !open ? "#55B8CC" : p > 80 ? "#F2B33D" : "#55B8CC";
            return (
              <Link key={c.id} to={`/claims/${c.id}`} className="hd-rij" data-s="">
                <span className="hd-lv" style={{ background: levKleur(c.leverancier) }}>{levLetters(c.leverancier)}</span>
                <span className="hd-rt"><b>{titelVan(c)}</b><small>{[c.leverancier, open && dagen != null ? `${dagen} / ${inst.dagen} dagen` : c.uitbesteed ? "uitbesteed" : ""].filter(Boolean).join(" · ")}</small></span>
                <span className="hd-rr"><span className="hd-ring" data-p={`${p}%`} style={{ ["--k" as string]: rk }} /><span className="hd-st" style={{ background: bg, color: fg }}>{te ? "Over termijn" : STATUS_LABEL[st]}</span><b className="hd-bd">{c.bedrag ? `€ ${heel(Number(c.bedrag))}` : "—"}</b></span>
              </Link>
            );
          })}
        </section>
      </div>
      <footer className="hd-sign"><span /><b>ClaimFlow</b><small>Garantieclaims · Medipoint {inst.vestiging?.replace(/^Vestiging\s*/i, "") || "Meppel"}</small><span /></footer>
    </section>
  );
}
