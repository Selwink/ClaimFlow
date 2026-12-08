import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { PaginaKop } from "../components/ui";
import { Link, useParams } from "react-router-dom";

const LOGO = `${import.meta.env.BASE_URL}werkplaats/medipoint-logo.png`;
const MAP = `${import.meta.env.BASE_URL}werkplaats/`;
/** The printable forms. The bed inspection sheet and the technical report are printed from rendered images; the report is landscape. */
const FORMULIEREN = {
  garantie: { titel: "Garantie- & bestelformulier", tekst: "Eén formulier voor garantie én bestellen. De monteur vult stap 1 t/m 3 in.", pdf: `${MAP}Garantie-en-bestelformulier.pdf` },
  keuring: { titel: "Keuring bedden", tekst: "Keuringsformulier voor bedden: visueel, functioneel, technisch en NEN 3140.", pdf: `${MAP}Keuringsformulier-bedden.pdf` },
  rapportage: { titel: "Technische rapportage", tekst: "Reparatievoorstel aan de zorgverzekeraar. De monteur vult stap 1 t/m 3 in. Print liggend (A4).", pdf: `${MAP}Technische-rapportage.pdf` },
  bordjes: { titel: "Bordjes", tekst: "A4-bordjes voor bakken en vakken. Kies hieronder welk bordje.", pdf: "" },
} as const;
type Soort = keyof typeof FORMULIEREN;

/** A4 signs for bins and shelves; the landscape ones print in landscape. */
const BORDJES = [
  { id: "garanties", titel: "Garanties nog te claimen", beeld: "garanties-nog-te-claimen.png", pdf: "Garanties-nog-te-claimen.pdf", liggend: false },
  { id: "nog", titel: "Nog te claimen", beeld: "nog-te-claimen-liggend.png", pdf: "Nog-te-claimen-liggend.pdf", liggend: true },
  { id: "vak70", titel: "Vak 70", beeld: "vak-70-liggend.png", pdf: "Vak-70-liggend.pdf", liggend: true },
  { id: "pakketjes", titel: "Pakketjes Medipoint", beeld: "pakketjes-medipoint-liggend.png", pdf: "Pakketjes-Medipoint-liggend.pdf", liggend: true },
  { id: "vak70s", titel: "Vak 70", beeld: "vak-70.png", pdf: "Vak-70.pdf", liggend: false },
  { id: "vak71", titel: "Vak 71", beeld: "vak-71-liggend.png", pdf: "Vak-71-liggend.pdf", liggend: true },
  { id: "vak71s", titel: "Vak 71", beeld: "vak-71.png", pdf: "Vak-71.pdf", liggend: false },
  { id: "pak5", titel: "Pakketjes Medipoint 5", beeld: "pakketjes-medipoint-5-liggend.png", pdf: "Pakketjes-Medipoint-5-liggend.pdf", liggend: true },
  { id: "pak5s", titel: "Pakketjes Medipoint 5", beeld: "pakketjes-medipoint-5.png", pdf: "Pakketjes-Medipoint-5.pdf", liggend: false },
] as const;

const VOORZIENING: Array<[string, string]> = [
  ["Voorzieningnummer", "Staat op de sticker of werkbon"], ["Jouw naam", "Voornaam is genoeg"],
  ["Framenummer", "Op het frame of de sticker · alleen invullen bij garantie"], ["Bouwjaar", "Maand-jaar, bijv. 08-25"],
];

/** One A4 warranty + order sheet, the same as the Word form: the mechanic fills in only the red part. */
function Vel() {
  return (
    <article className="wp-vel">
      <header className="wp-kop">
        <div className="wp-kop-l"><b>Garantie- &amp; bestelformulier</b><span>Werkplaats</span></div>
        <div className="wp-kop-r"><img src={LOGO} alt="Medipoint" /></div>
      </header>
      <p className="wp-uitleg">Monteur: vul stap 1 t/m 3 in (het rode deel). De werkvoorbereider doet stap 4.</p>
      <p className="wp-vink wp-waarvoor"><b>Waarvoor?</b><span>☐ Garantie (iets is kapot)</span><span>☐ Bestellen</span></p>
      <h3><i>1</i> De voorziening</h3>
      <div className="wp-groot wp-vier">{VOORZIENING.map(([l, h]) => l === "Jouw naam"
        ? <div key={l}><b>Monteur</b><small>Omcirkel je naam</small><span className="wp-namen">{["Mick", "Peter", "Victor"].map((n) => <i key={n}>{n}</i>)}</span></div>
        : <div key={l}><b>{l}</b><small>{h}</small></div>)}</div>
      <h3><i>2</i> Wat is er kapot?</h3>
      <div className="wp-groot wp-een"><div><b>Probleem</b><small>Alleen het kapotte onderdeel, kort: bijv. “spindel defect”</small></div></div>
      <h3><i>3</i> Wat moet er besteld worden? <em className="wp-wie">(monteur)</em></h3>
      <p className="wp-hint">Schrijf op welk onderdeel je nodig hebt en hoeveel, bijv. “spindel Vela” of “achterwiel 12 inch”.</p>
      <table className="wp-regels">
        <thead><tr><th>Welk onderdeel?</th><th>Aantal</th></tr></thead>
        <tbody>{Array.from({ length: 5 }, (_, i) => <tr key={i}><td /><td /></tr>)}</tbody>
      </table>
      <h3><i>4</i> Voor de werkvoorbereider</h3>
      <div className="wp-wvb">{["Datum", "Ordernummer", "Klaar ✓"].map((x) => <div key={x}>{x}</div>)}</div>
      <footer>Medipoint · Werkplaats Meppel</footer>
    </article>
  );
}

/** Forms: printable sheets for the workshop. */
export function Werkplaats() {
  const { soort: param } = useParams();
  const soort: Soort = param === "keuring" || param === "rapportage" ? param : param === "bordjes" || param === "garanties" ? "bordjes" : "garantie";
  const f = FORMULIEREN[soort];
  const [aantal, setAantal] = useState(1);
  const [bordId, setBordId] = useState<string>(param === "garanties" ? "garanties" : "nog");
  const bord = BORDJES.find((b) => b.id === bordId) || BORDJES[0];
  const pdf = soort === "bordjes" ? `${MAP}${bord.pdf}` : f.pdf;
  // print only the sheets: the class switches off the app background while printing from this page
  useEffect(() => { document.documentElement.classList.add("wp-printen"); return () => document.documentElement.classList.remove("wp-printen"); }, []);
  return (
    <div className="pagina wp">
      <div className="geen-print">
        <PaginaKop boven="Formulieren" titel={f.titel} />
        <nav className="wp-tabs" aria-label="Formulier kiezen">
          {(Object.keys(FORMULIEREN) as Soort[]).map((k) => (
            <Link key={k} to={k === "garantie" ? "/formulieren" : `/formulieren/${k}`} className={k === soort ? "aan" : ""} aria-current={k === soort ? "page" : undefined}>{FORMULIEREN[k].titel}</Link>
          ))}
        </nav>
        {soort === "bordjes" && (
          <nav className="wp-tabs wp-bordjes" aria-label="Bordje kiezen">
            {BORDJES.map((b) => <button key={b.id} type="button" className={b.id === bord.id ? "aan" : ""} aria-pressed={b.id === bord.id} onClick={() => setBordId(b.id)}>{b.titel} · {b.liggend ? "liggend" : "staand"}</button>)}
          </nav>
        )}
        <section className="wp-balk">
          <div className="wp-balk-tekst">
            <b>Uitprinten</b>
            <span>{soort === "bordjes" ? `${bord.titel} — A4 ${bord.liggend ? "liggend" : "staand"}.` : f.tekst}</span>
          </div>
          <label className="wp-aantal">Aantal vellen
            <select value={aantal} onChange={(e) => setAantal(Number(e.target.value))}>
              {[1, 2, 5, 10, 20].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <button type="button" className="knop primair wp-print" onClick={() => window.print()}><Icon naam="printer" maat={18} /> Printen</button>
          <a className="knop" href={pdf} download><Icon naam="download" maat={18} /> Pdf</a>
        </section>
      </div>
      <div className="wp-vellen">{Array.from({ length: aantal }, (_, i) => soort === "keuring"
        ? <img key={i} className="wp-vel wp-beeld" src={`${MAP}keuring-bedden.png`} alt="Keuringsformulier bedden" />
        : soort === "rapportage"
          ? <img key={i} className="wp-vel wp-beeld wp-liggend" src={`${MAP}technische-rapportage.png`} alt="Technische rapportage" />
          : soort === "bordjes"
            ? <img key={i} className={`wp-vel wp-beeld${bord.liggend ? " wp-liggend" : ""}`} src={`${MAP}${bord.beeld}`} alt={bord.titel} />
            : <Vel key={i} />)}</div>
    </div>
  );
}
