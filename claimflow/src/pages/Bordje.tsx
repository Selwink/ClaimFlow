import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { PaginaKop } from "../components/ui";

/** An A4 sign you type yourself: black first line, red slanted second line, red rule, optional line below. */
interface Tekst { r1: string; r2: string; onder: string; liggend: boolean }

const OPSLAG = "claimflow-bordje";
const BEGIN: Tekst = { r1: "Vak", r2: "69", onder: "Goederen ontvangst", liggend: true };
const PX_PER_MM = 96 / 25.4;
// largest letter sizes (mm); the text shrinks until it fits the sheet
const MAX = { r1: 70, r2: 120, onder: 18 };

function lees(): Tekst {
  try { const t = JSON.parse(localStorage.getItem(OPSLAG) || ""); if (t && typeof t.r1 === "string") return { ...BEGIN, ...t }; } catch { /* first visit or blocked storage */ }
  return BEGIN;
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
function maten(t: Tekst) {
  const binnenB = (t.liggend ? 297 : 210) - 2 * 20 - 4, binnenH = (t.liggend ? 210 : 297) - 2 * 9 - 2 * 16;
  const past = (tekst: string, max: number, schuin: boolean, spatie: number) => {
    const w = breedte(tekst, max, schuin, spatie) + (schuin ? 4 : 0);
    return w > binnenB ? max * (binnenB / w) : max;
  };
  let r1 = t.r1.trim() ? past(t.r1, MAX.r1, false, -0.02) : 0;
  let r2 = t.r2.trim() ? past(t.r2, MAX.r2, true, -0.02) : 0;
  let on = t.onder.trim() ? past(t.onder, MAX.onder, false, -0.01) : 0;
  const hoogte = () => r1 * 0.9 + (r2 ? r2 * 0.85 + 2 : 0) + 13 + (on ? on + 8 : 0);
  const h = hoogte();
  if (h > binnenH) { const f = (binnenH - 13) / (h - 13); r1 *= f; r2 *= f; on *= f; }
  return { r1, r2, on };
}

/** One A4 sheet at real size (mm). */
function Vel({ t, klaar }: { t: Tekst; klaar: number }) {
  const m = useMemo(() => maten(t), [t, klaar]);
  return (
    <div className={`bj-vel${t.liggend ? " bj-liggend" : ""}`} style={{ width: `${t.liggend ? 297 : 210}mm`, height: `${t.liggend ? 210 : 297}mm` }}>
      <div className="bj-streep"><i /><i /><i /><i /><i /></div>
      <div className="bj-tekst">
        {m.r1 > 0 && <b className="bj-r1" style={{ fontSize: `${m.r1}mm` }}>{t.r1}</b>}
        {m.r2 > 0 && <em className="bj-r2" style={{ fontSize: `${m.r2}mm` }}>{t.r2}</em>}
        <i className="bj-lijn" style={{ marginTop: `${Math.max(10, m.r2 * 0.22)}mm` }} />
        {m.on > 0 && <span className="bj-onder" style={{ fontSize: `${m.on}mm` }}>{t.onder}</span>}
      </div>
      <div className="bj-streep"><i /><i /><i /><i /><i /></div>
    </div>
  );
}

/** Forms: make your own A4 sign, see it straight away and print it. */
export function Bordje() {
  const [t, setT] = useState<Tekst>(lees);
  const [aantal, setAantal] = useState(1);
  const plek = useRef<HTMLDivElement>(null);
  const [schaal, setSchaal] = useState(0.5);
  // measure again once the sign font has loaded
  const [klaar, setKlaar] = useState(0);
  useEffect(() => { void document.fonts?.load("800 100px Barlow").then(() => document.fonts.load("italic 800 100px Barlow")).then(() => setKlaar((k) => k + 1)); }, []);
  const zet = (d: Partial<Tekst>) => setT((o) => ({ ...o, ...d }));
  useEffect(() => { try { localStorage.setItem(OPSLAG, JSON.stringify(t)); } catch { /* storage blocked */ } }, [t]);
  // print only the sheet, on A4 in the chosen direction, without the page margin
  useEffect(() => { document.documentElement.classList.add("wp-printen", "bj-printen"); return () => document.documentElement.classList.remove("wp-printen", "bj-printen"); }, []);
  // the sheet is drawn at real size and scaled down to fit the screen
  useLayoutEffect(() => {
    const el = plek.current; if (!el) return;
    const meet = () => setSchaal(Math.min(1, el.clientWidth / ((t.liggend ? 297 : 210) * PX_PER_MM)));
    meet(); const ro = new ResizeObserver(meet); ro.observe(el); return () => ro.disconnect();
  }, [t.liggend]);
  const hoog = (t.liggend ? 210 : 297) * PX_PER_MM * schaal;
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
        <section className="bj-invul" aria-label="Tekst van het bordje">
          <label><span>Bovenste regel (zwart)</span><input value={t.r1} onChange={(e) => zet({ r1: e.target.value })} maxLength={40} placeholder="Bijv. Vak" /></label>
          <label><span>Tweede regel (rood)</span><input value={t.r2} onChange={(e) => zet({ r2: e.target.value })} maxLength={40} placeholder="Bijv. 69" /></label>
          <label className="bj-breed"><span>Tekst onder de lijn (mag leeg)</span><input value={t.onder} onChange={(e) => zet({ onder: e.target.value })} maxLength={60} placeholder="Bijv. Goederen ontvangst" /></label>
          <div className="bj-keus" role="group" aria-label="Richting">
            <button type="button" className={t.liggend ? "aan" : ""} aria-pressed={t.liggend} onClick={() => zet({ liggend: true })}>A4 liggend</button>
            <button type="button" className={!t.liggend ? "aan" : ""} aria-pressed={!t.liggend} onClick={() => zet({ liggend: false })}>A4 staand</button>
          </div>
        </section>
        <section className="wp-balk">
          <div className="wp-balk-tekst"><b>Uitprinten</b><span>Wat je typt, zie je hieronder meteen. Print op A4 {t.liggend ? "liggend" : "staand"}, ware grootte.</span></div>
          <label className="wp-aantal">Aantal vellen
            <select value={aantal} onChange={(e) => setAantal(Number(e.target.value))}>{[1, 2, 3, 5, 10].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </label>
          <button type="button" className="knop" onClick={() => setT(BEGIN)}>Opnieuw</button>
          <button type="button" className="knop primair wp-print" onClick={() => window.print()} disabled={!t.r1.trim() && !t.r2.trim()}><Icon naam="printer" maat={18} /> Printen</button>
        </section>
      </div>
      <div className="bj-plek" ref={plek} style={{ height: hoog }}>
        <div className="bj-schaal" style={{ transform: `scale(${schaal})` }}><Vel t={t} klaar={klaar} /></div>
      </div>
      <div className="bj-print">{Array.from({ length: aantal }, (_, i) => <Vel key={i} t={t} klaar={klaar} />)}</div>
    </div>
  );
}
