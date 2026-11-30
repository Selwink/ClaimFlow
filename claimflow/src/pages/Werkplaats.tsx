import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { PaginaKop } from "../components/ui";

const LOGO = `${import.meta.env.BASE_URL}werkplaats/medipoint-logo.png`;
const PDF = `${import.meta.env.BASE_URL}werkplaats/Garantie-en-bestelformulier.pdf`;

const VOORZIENING: Array<[string, string]> = [
  ["Voorzieningnummer", "Staat op de sticker of werkbon"], ["Type voorziening", "Bijv. rolstoel, matras, bed"], ["Jouw naam", "Voornaam is genoeg"],
  ["Framenummer", "Op het frame of de sticker"], ["Bouwjaar", "Maand-jaar, bijv. 08-25"],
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
      <p className="wp-vink wp-waarvoor"><b>Waarvoor?</b><span>☐ Garantie (iets is kapot)</span><span>☐ Bestellen</span><span>☐ Spoed</span></p>
      <h3><i>1</i> De voorziening</h3>
      <div className="wp-groot wp-zes">{VOORZIENING.map(([l, h]) => <div key={l}><b>{l}</b><small>{h}</small></div>)}</div>
      <h3><i>2</i> Wat is er kapot?</h3>
      <div className="wp-groot wp-een"><div><b>Probleem</b><small>Alleen het kapotte onderdeel, kort: bijv. “spindel defect”</small></div></div>
      <h3><i>3</i> Wat moet er besteld worden? <em className="wp-wie">(monteur)</em></h3>
      <p className="wp-hint">Schrijf op welk onderdeel je nodig hebt en hoeveel, bijv. “spindel Vela” of “achterwiel 12 inch”.</p>
      <table className="wp-regels">
        <thead><tr><th>Welk onderdeel?</th><th>Aantal</th></tr></thead>
        <tbody>{Array.from({ length: 5 }, (_, i) => <tr key={i}><td /><td /></tr>)}</tbody>
      </table>
      <h3><i>4</i> Voor de werkvoorbereider</h3>
      <div className="wp-wvb">{["Datum", "Leverancier", "Inkoopnummer", "Klaar ✓"].map((x) => <div key={x}>{x}</div>)}</div>
      <footer>Medipoint · Werkplaats Meppel</footer>
    </article>
  );
}

/** Workshop: printable forms for the mechanics. */
export function Werkplaats() {
  const [aantal, setAantal] = useState(1);
  // print only the sheets: the class switches off the app background while printing from this page
  useEffect(() => { document.documentElement.classList.add("wp-printen"); return () => document.documentElement.classList.remove("wp-printen"); }, []);
  return (
    <div className="pagina wp">
      <div className="geen-print">
        <PaginaKop boven="Werkplaats" titel="Garantie- & bestelformulier" />
        <section className="wp-balk">
          <div className="wp-balk-tekst">
            <b>Uitprinten voor de werkplaats</b>
            <span>Eén formulier voor garantie én bestellen. De monteur vult stap 1 t/m 3 in.</span>
          </div>
          <label className="wp-aantal">Aantal vellen
            <select value={aantal} onChange={(e) => setAantal(Number(e.target.value))}>
              {[1, 2, 5, 10, 20].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <button type="button" className="knop primair wp-print" onClick={() => window.print()}><Icon naam="printer" maat={18} /> Printen</button>
          <a className="knop" href={PDF} download><Icon naam="download" maat={18} /> Pdf</a>
        </section>
      </div>
      <div className="wp-vellen">{Array.from({ length: aantal }, (_, i) => <Vel key={i} />)}</div>
    </div>
  );
}
