import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PaginaKop } from "../components/ui";

/** An A4 sign you type yourself: black first line, red slanted second line, red rule, optional line below. */
interface Tekst { r1: string; r2: string; onder: string; liggend: boolean }
/** A sign for a part of an adapted chair: which part and depot place, then its details. No order number. */
interface Stoel { deel: string; depotnr: string; merk: string; type: string; onderdeel: string; lengte: string; breedte: string; hardheid: string; lumbaal: string; kleurStd: string; kleurAfw: string; opmerking: string }
type Soort = "vrij" | "stoel";

const OPSLAG = "claimflow-bordje";
const BEGIN: Tekst = { r1: "Vak", r2: "69", onder: "Goederen ontvangst", liggend: true };
const STOEL_BEGIN: Stoel = { deel: "Rugleuning", depotnr: "", merk: "", type: "", onderdeel: "", lengte: "", breedte: "", hardheid: "", lumbaal: "", kleurStd: "", kleurAfw: "", opmerking: "" };
const DELEN = ["Rugleuning", "Nekkussen", "Zitting", "Hoezen", "Overig"];
const STOEL_VELDEN: Array<{ k: keyof Stoel; l: string; p: string; kort?: boolean; lijst?: string[] }> = [
  { k: "deel", l: "Soort onderdeel", p: "Bijv. Rugleuning", lijst: DELEN },
  { k: "depotnr", l: "Depotnr.", p: "Bijv. 12", kort: true },
  { k: "merk", l: "Merk", p: "Bijv. Fitform" },
  { k: "type", l: "Type", p: "Bijv. Pro" },
  { k: "onderdeel", l: "Uitvoering", p: "Bijv. ILP Extra" },
  { k: "hardheid", l: "Hardheid", p: "Bijv. Normaal", lijst: ["Zacht", "Normaal", "Hard"] },
  { k: "lengte", l: "Lengte (cm)", p: "Bijv. 72", kort: true },
  { k: "breedte", l: "Breedte (cm)", p: "Bijv. 45", kort: true },
  { k: "lumbaal", l: "Lumbaal", p: "Ja of nee", lijst: ["Ja", "Nee"] },
  { k: "kleurStd", l: "Kleur (standaard)", p: "Bijv. Uniform (kleur)" },
  { k: "kleurAfw", l: "Kleur (afwijkend)", p: "Bijv. Sarkotex zwart" },
  { k: "opmerking", l: "Opmerking", p: "Bijv. Linak" },
];
/** The details printed under the title, only the ones filled in. */
function details(s: Stoel): Array<[string, string]> {
  const maat = [s.lengte.trim(), s.breedte.trim()].filter(Boolean).join(" × ");
  const rij: Array<[string, string]> = [["Merk", s.merk], ["Type", s.type], ["Uitvoering", s.onderdeel], ["Maat", maat ? `${maat} cm` : ""], ["Hardheid", s.hardheid], ["Lumbaal", s.lumbaal], ["Kleur (standaard)", s.kleurStd], ["Kleur (afwijkend)", s.kleurAfw], ["Opmerking", s.opmerking]];
  return rij.filter(([, v]) => v.trim()) as Array<[string, string]>;
}
const PX_PER_MM = 96 / 25.4;
// largest letter sizes (mm); the text shrinks until it fits the sheet
const MAX = { r1: 70, r2: 120, onder: 18 };

function lees(): { t: Tekst; stoel: Stoel; soort: Soort } {
  try {
    const o = JSON.parse(localStorage.getItem(OPSLAG) || "");
    if (o && typeof o.r1 === "string") return { t: { ...BEGIN, ...o }, stoel: STOEL_BEGIN, soort: "vrij" };
    if (o && o.t) return { t: { ...BEGIN, ...o.t }, stoel: { ...STOEL_BEGIN, ...(o.stoel || {}) }, soort: o.soort === "stoel" ? "stoel" : "vrij" };
  } catch { /* first visit or blocked storage */ }
  return { t: BEGIN, stoel: STOEL_BEGIN, soort: "vrij" };
}

// text width in mm for a letter size in mm, measured with the same font as the sign (works for hidden print copies too)
let doek: CanvasRenderingContext2D | null = null;
function breedte(tekst: string, mm: number, schuin: boolean, spatie: number): number {
  doek = doek || document.createElement("canvas").getContext("2d");
  if (!doek) return tekst.length * mm * 0.55;
  doek.font = `${schuin ? "italic " : ""}800 100px Barlow, system-ui, sans-serif`;
  return (doek.measureText(tekst).width / 100) * mm + tekst.length * spatie * mm;
}

/** Letter sizes (mm) so every line fits the width, then all shrink together if the height is too small. */
function maten(t: Tekst, max = MAX, extraH = 0) {
  const binnenB = (t.liggend ? 297 : 210) - 2 * 20 - 4, binnenH = (t.liggend ? 210 : 297) - 2 * 9 - 2 * 16 - extraH;
  const past = (tekst: string, max: number, schuin: boolean, spatie: number) => {
    const w = breedte(tekst, max, schuin, spatie) + (schuin ? 4 : 0);
    return w > binnenB ? max * (binnenB / w) : max;
  };
  let r1 = t.r1.trim() ? past(t.r1, max.r1, false, -0.02) : 0;
  let r2 = t.r2.trim() ? past(t.r2, max.r2, true, -0.02) : 0;
  let on = t.onder.trim() ? past(t.onder, max.onder, false, -0.01) : 0;
  const hoogte = () => r1 * 0.9 + (r2 ? r2 * 0.85 + 2 : 0) + 13 + (on ? on + 8 : 0);
  const h = hoogte();
  if (h > binnenH) { const f = (binnenH - 13) / (h - 13); r1 *= f; r2 *= f; on *= f; }
  return { r1, r2, on };
}

/** Layout of the details block: columns, letter size and height (mm), worked out from the text so print copies match. */
function detailMaat(rij: Array<[string, string]>, liggend: boolean) {
  const kol = liggend ? 3 : 2, gat = 8, binnenB = (liggend ? 297 : 210) - 2 * 20;
  const kolB = (binnenB - (kol - 1) * gat) / kol;
  let v = liggend ? 9 : 8.5;
  const regels = (w: string) => Math.ceil(Math.max(1, breedte(w, v, false, 0)) / kolB);
  // smaller letters when a value would need more than two lines
  while (v > 5 && rij.some(([, w]) => regels(w) > 2)) v -= 0.5;
  let h = 0;
  for (let i = 0; i < rij.length; i += kol) h += 4 + 1.5 + Math.max(...rij.slice(i, i + kol).map(([, w]) => Math.min(2, regels(w)))) * v * 1.08 + 5;
  return { kol, v, h: rij.length ? h + 6 : 0 };
}

/** One A4 sheet at real size (mm). */
function Vel({ t, klaar, stoel }: { t: Tekst; klaar: number; stoel?: Stoel }) {
  const rij = useMemo(() => (stoel ? details(stoel) : []), [stoel]);
  const d = useMemo(() => detailMaat(rij, t.liggend), [rij, t.liggend, klaar]);
  const m = useMemo(() => (stoel ? maten(t, { r1: 45, r2: 80, onder: 0 }, d.h) : maten(t)), [t, klaar, stoel, d.h]);
  return (
    <div className={`bj-vel${t.liggend ? " bj-liggend" : ""}`} style={{ width: `${t.liggend ? 297 : 210}mm`, height: `${t.liggend ? 210 : 297}mm` }}>
      <div className="bj-streep"><i /><i /><i /><i /><i /></div>
      <div className="bj-tekst">
        {m.r1 > 0 && <b className="bj-r1" style={{ fontSize: `${m.r1}mm` }}>{t.r1}</b>}
        {m.r2 > 0 && <em className="bj-r2" style={{ fontSize: `${m.r2}mm` }}>{t.r2}</em>}
        <i className="bj-lijn" style={{ marginTop: `${Math.max(10, m.r2 * 0.22)}mm` }} />
        {m.on > 0 && <span className="bj-onder" style={{ fontSize: `${m.on}mm` }}>{t.onder}</span>}
        {rij.length > 0 && (
          <dl className="bj-details" style={{ gridTemplateColumns: `repeat(${d.kol},minmax(0,1fr))` }}>
            {rij.map(([l, w]) => <div key={l}><dt>{l}</dt><dd style={{ fontSize: `${d.v}mm` }}>{w}</dd></div>)}
          </dl>
        )}
      </div>
      <div className="bj-streep"><i /><i /><i /><i /><i /></div>
    </div>
  );
}

/** Forms: make your own A4 sign, see it straight away and print it. */
export function Bordje() {
  const begin = useMemo(lees, []);
  const [soort, setSoort] = useState<Soort>(begin.soort);
  const [vrij, setVrij] = useState<Tekst>(begin.t);
  const [stoel, setStoel] = useState<Stoel>(begin.stoel);
  // the chair sign uses the same sheet: part name in black, depot number in red
  const t: Tekst = soort === "stoel" ? { r1: stoel.deel, r2: stoel.depotnr.trim() ? `Depot ${stoel.depotnr.trim()}` : "", onder: "", liggend: vrij.liggend } : vrij;
  const setT = (n: Tekst) => setVrij(n);
  const [aantal, setAantal] = useState(1);
  const plek = useRef<HTMLDivElement>(null);
  const [schaal, setSchaal] = useState(0.5);
  // measure again once the sign font has loaded
  const [klaar, setKlaar] = useState(0);
  useEffect(() => { void document.fonts?.load("800 100px Barlow").then(() => document.fonts.load("italic 800 100px Barlow")).then(() => setKlaar((k) => k + 1)); }, []);
  const zet = (d: Partial<Tekst>) => setVrij((o) => ({ ...o, ...d }));
  const zetS = (d: Partial<Stoel>) => setStoel((o) => ({ ...o, ...d }));
  useEffect(() => { try { localStorage.setItem(OPSLAG, JSON.stringify({ t: vrij, stoel, soort })); } catch { /* storage blocked */ } }, [vrij, stoel, soort]);
  // print only the sheet, on A4 in the chosen direction, without the page margin
  useEffect(() => { document.documentElement.classList.add("wp-printen", "bj-printen"); return () => document.documentElement.classList.remove("wp-printen", "bj-printen"); }, []);
  // the sheet is drawn at real size and scaled down to fit the screen
  useLayoutEffect(() => {
    const el = plek.current; if (!el) return;
    const meet = () => setSchaal(Math.min(1, el.clientWidth / ((t.liggend ? 297 : 210) * PX_PER_MM)));
    meet(); const ro = new ResizeObserver(meet); ro.observe(el); return () => ro.disconnect();
  }, [t.liggend]);
  const hoog = (t.liggend ? 210 : 297) * PX_PER_MM * schaal;
  const Richting = () => (
    <div className="bj-keus" role="group" aria-label="Richting">
      <button type="button" className={t.liggend ? "aan" : ""} aria-pressed={t.liggend} onClick={() => zet({ liggend: true })}>A4 liggend</button>
      <button type="button" className={!t.liggend ? "aan" : ""} aria-pressed={!t.liggend} onClick={() => zet({ liggend: false })}>A4 staand</button>
    </div>
  );
  return (
    <div className="pagina wp bj">
      <style>{`@media print{@page{size:A4 ${t.liggend ? "landscape" : "portrait"};margin:0}}`}</style>
      <div className="geen-print">
        <PaginaKop boven="Formulieren" titel="Bordje maken" />
        <nav className="wp-tabs" aria-label="Formulier kiezen">
          <Link to="/formulieren">Garantie- & bestelformulier</Link>
          <Link to="/formulieren/keuring">Keuring bedden</Link>
          <Link to="/formulieren/rapportage">Technische rapportage</Link>
          <Link to="/formulieren/bordje" className="aan" aria-current="page">Bordje maken</Link>
        </nav>
        <div className="bj-keus bj-soort" role="group" aria-label="Soort bordje">
          <button type="button" className={soort === "vrij" ? "aan" : ""} aria-pressed={soort === "vrij"} onClick={() => setSoort("vrij")}>Vrij bordje</button>
          <button type="button" className={soort === "stoel" ? "aan" : ""} aria-pressed={soort === "stoel"} onClick={() => setSoort("stoel")}>Onderdeel aangepaste stoel</button>
        </div>
        {soort === "vrij" ? (
          <section className="bj-invul" aria-label="Tekst van het bordje">
            <label><span>Bovenste regel (zwart)</span><input value={vrij.r1} onChange={(e) => zet({ r1: e.target.value })} maxLength={40} placeholder="Bijv. Vak" /></label>
            <label><span>Tweede regel (rood)</span><input value={vrij.r2} onChange={(e) => zet({ r2: e.target.value })} maxLength={40} placeholder="Bijv. 69" /></label>
            <label className="bj-breed"><span>Tekst onder de lijn (mag leeg)</span><input value={vrij.onder} onChange={(e) => zet({ onder: e.target.value })} maxLength={60} placeholder="Bijv. Goederen ontvangst" /></label>
            <Richting />
          </section>
        ) : (
          <section className="bj-invul bj-stoel" aria-label="Onderdeel aangepaste stoel">
            {STOEL_VELDEN.map((v) => (
              <label key={v.k} className={v.kort ? "bj-kort" : undefined}><span>{v.l}</span>
                <input value={stoel[v.k]} onChange={(e) => zetS({ [v.k]: e.target.value })} maxLength={v.k === "opmerking" ? 80 : 50} placeholder={v.p} list={v.lijst ? `bj-l-${v.k}` : undefined} inputMode={v.kort ? "numeric" : undefined} />
                {v.lijst && <datalist id={`bj-l-${v.k}`}>{v.lijst.map((o) => <option key={o} value={o} />)}</datalist>}
              </label>
            ))}
            <p className="bj-uitleg">Lege velden komen niet op het bordje.</p>
            <Richting />
          </section>
        )}
        <section className="wp-balk">
          <div className="wp-balk-tekst"><b>Uitprinten</b><span>Wat je typt, zie je hieronder meteen. Print op A4 {t.liggend ? "liggend" : "staand"}, ware grootte.</span></div>
          <label className="wp-aantal">Aantal vellen
            <select value={aantal} onChange={(e) => setAantal(Number(e.target.value))}>{[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
          <button type="button" className="knop" onClick={() => (soort === "stoel" ? setStoel(STOEL_BEGIN) : setT(BEGIN))}>{soort === "stoel" ? "Leegmaken" : "Opnieuw"}</button>
          <button type="button" className="knop primair wp-print" onClick={() => window.print()} disabled={!t.r1.trim() && !t.r2.trim()}><Icon naam="printer" maat={18} /> Printen</button>
        </section>
      </div>
      <div className="bj-plek" ref={plek} style={{ height: hoog }}>
        <div className="bj-schaal" style={{ transform: `scale(${schaal})` }}><Vel t={t} klaar={klaar} stoel={soort === "stoel" ? stoel : undefined} /></div>
      </div>
      <div className="bj-print">{Array.from({ length: aantal }, (_, i) => <Vel key={i} t={t} klaar={klaar} stoel={soort === "stoel" ? stoel : undefined} />)}</div>
    </div>
  );
}
