import { useEffect, useState } from "react";
import { Icon } from "../components/Icon";
import { PaginaKop } from "../components/ui";

const LOGO = `${import.meta.env.BASE_URL}werkplaats/medipoint-logo.png`;
const PDF = `${import.meta.env.BASE_URL}werkplaats/Bestelformulier-werkplaats.pdf`;

/** One A4 order sheet, the same as the Word form: the mechanic fills in only the red part. */
function Vel() {
  return (
    <article className="wp-vel">
      <header className="wp-kop">
        <div className="wp-kop-l"><b>Bestelformulier</b><span>Werkplaats</span></div>
        <div className="wp-kop-r"><img src={LOGO} alt="Medipoint" /></div>
      </header>
      <p className="wp-uitleg">Monteur: vul alleen het rode deel in. De werkvoorbereider doet de rest.</p>
      <h3><i>1</i> Voor de monteur</h3>
      <div className="wp-groot">
        <div><b>Voorzieningnummer</b><small>Staat op de sticker of werkbon</small></div>
        <div><b>Jouw naam</b><small>Voornaam is genoeg</small></div>
      </div>
      <h3><i>2</i> Wat moet er besteld worden?</h3>
      <p className="wp-hint">Schrijf gewoon op wat je nodig hebt, bijv. “spindel Vela” of “achterwiel 12 inch”.</p>
      <table className="wp-regels">
        <thead><tr><th>Welk onderdeel?</th><th>Aantal</th></tr></thead>
        <tbody>{Array.from({ length: 6 }, (_, i) => <tr key={i}><td /><td /></tr>)}</tbody>
      </table>
      <p className="wp-vink"><span>☐ Spoed</span><span>☐ Valt onder garantie</span></p>
      <h3><i>3</i> Voor de werkvoorbereider</h3>
      <div className="wp-wvb">{["Datum", "Leverancier", "Inkoopnummer", "Besteld ✓"].map((x) => <div key={x}>{x}</div>)}</div>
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
        <PaginaKop boven="Werkplaats" titel="Bestelformulier" />
        <section className="wp-balk">
          <div className="wp-balk-tekst">
            <b>Uitprinten voor de werkplaats</b>
            <span>De monteur vult alleen voorzieningnummer, naam en onderdelen in.</span>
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
