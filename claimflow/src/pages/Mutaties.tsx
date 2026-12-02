import { useMemo, useRef, useState } from "react";
import { Icon } from "../components/Icon";
import { Leeg } from "../components/ui";
import { useToast } from "../state/Toast";
import { useStore } from "../state/Store";
import { bewaarMutatiesTeam } from "../lib/api";
import { euroKort } from "../lib/format";
import { bewaarMutaties, laadMutaties, laadVoorraad, leesMutaties, perMaand, type Mutaties as MutT } from "../lib/voorraad";

const rond = (n: number) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10).toLocaleString("nl-NL");
const datumKort = (d: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" }) : "");

/** Mutations: how much of each part goes out, roughly per month, from the Medux export "Bekijk voorraadmutaties". */
export function Mutaties() {
  const toast = useToast();
  const { magBewerken } = useStore();
  const [m, setM] = useState<MutT | null>(() => laadMutaties());
  const [zoek, setZoek] = useState("");
  const [alleen, setAlleen] = useState(false);
  const [aantal, setAantal] = useState(40);
  const kies = useRef<HTMLInputElement>(null);
  const minMax = useMemo(() => new Map((laadVoorraad()?.artikelen || []).map((a) => [a.nr, a])), []);

  const leesIn = async (f?: File) => {
    if (!f) return;
    try {
      const r = leesMutaties(await f.text());
      if (!r.artikelen.length) throw new Error("leeg");
      const nieuw = { ...r, bestand: f.name, ingelezen: new Date().toISOString() };
      bewaarMutaties(nieuw); setM(nieuw);
      const tekst = `${r.regels.toLocaleString("nl-NL")} mutaties gelezen · ${r.artikelen.length} onderdelen`;
      if (magBewerken) { try { await bewaarMutatiesTeam(nieuw); toast(`${tekst} · opgeslagen voor het team`); } catch { toast(`${tekst} (alleen op dit apparaat)`); } } else toast(tekst);
    } catch { toast("Dit bestand kon niet gelezen worden. Kies de CSV-export 'Bekijk voorraadmutaties' uit Medux."); }
  };
  const invoer = <input ref={kies} type="file" accept=".csv,text/csv" hidden onChange={(e) => { void leesIn(e.target.files?.[0]); e.target.value = ""; }} />;

  if (!m) return (
    <section className="vr-leeg">
      <span className="vr-leeg-ic"><Icon naam="grafiek" maat={28} /></span>
      <h2>Lees je mutaties in</h2>
      <p>Download in Medux <b>Bekijk voorraadmutaties</b> als CSV en kies het bestand hier. Je ziet dan per onderdeel hoeveel er ongeveer per maand uitgaat.</p>
      {magBewerken && <button type="button" className="knop knop-rood" onClick={() => kies.current?.click()}><Icon naam="upload" maat={18} /> CSV kiezen</button>}
      <small>{magBewerken ? "Daarna ziet het hele team het meteen." : "Een beheerder kan de mutaties voor het hele team inlezen."}</small>{invoer}
    </section>
  );

  const z = zoek.trim().toLowerCase();
  const advies = (nr: string, pm: number) => { const s = minMax.get(nr); return !!s && s.max > 0 && pm > s.min; };
  const lijst = [...m.artikelen].sort((x, y) => perMaand(y) - perMaand(x)).filter((a) => (!z || `${a.nr} ${a.omschrijving} ${a.leverancier}`.toLowerCase().includes(z)) && (!alleen || advies(a.nr, perMaand(a))));
  const totaal12 = m.artikelen.reduce((s, a) => s + a.uit12, 0);
  const waarde12 = m.artikelen.reduce((s, a) => s + a.uit12 * a.prijs, 0);
  const actief = m.artikelen.filter((a) => a.uit12 > 0).length;
  const max = Math.max(1, ...m.artikelen.map(perMaand));
  const krap = m.artikelen.filter((a) => advies(a.nr, perMaand(a))).length;

  return (
    <>
      {invoer}
      <section className="vr-kpi">
        <div className="mt-k"><small>Uit · laatste 12 mnd</small><b>{totaal12.toLocaleString("nl-NL")}</b><span>{actief} onderdelen gebruikt</span></div>
        <div className="mt-k vr-pet"><small>Per maand</small><b>± {Math.round(totaal12 / 12).toLocaleString("nl-NL")}</b><span>stuks gemiddeld</span></div>
        <button type="button" className={`vr-rood${alleen ? " aan" : ""}`} onClick={() => setAlleen(!alleen)} disabled={!minMax.size}><small>Min krap</small><b>{minMax.size ? krap : "–"}</b><span>{minMax.size ? "min < verbruik 1 maand" : "lees instellingen in"}</span></button>
      </section>
      <div className="vr-zoek"><label><Icon naam="zoek" maat={18} /><input value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Onderdeel of nummer" aria-label="Zoek onderdeel" /></label>
        {magBewerken && <button type="button" className="knop knop-zacht" onClick={() => kies.current?.click()}><Icon naam="vernieuw" maat={16} /> Nieuwe export</button>}</div>
      <p className="vr-telling">{datumKort(m.van)} t/m {datumKort(m.tot)} · {m.regels.toLocaleString("nl-NL")} mutaties · waarde uit ± {euroKort(waarde12)} per jaar (brutoprijs)</p>
      {lijst.length === 0 ? <Leeg titel="Niets gevonden" tekst="Probeer een andere zoekterm." /> : (
        <ol className="mt-lijst">
          {lijst.slice(0, aantal).map((a, i) => {
            const pm = perMaand(a), s = minMax.get(a.nr), te = advies(a.nr, pm);
            return (
              <li key={a.nr} className={te ? "krap" : ""}>
                <span className="mt-nr">{i + 1}</span>
                <span className="mt-t"><b>{a.omschrijving}</b><small>{a.nr} · {a.leverancier}{s ? ` · min ${s.min} / max ${s.max}` : ""}</small>
                  <span className="mt-balk"><i style={{ width: `${Math.min(100, (pm / max) * 100)}%` }} /></span></span>
                <span className="mt-pm"><b>± {rond(pm)}</b><small>per maand</small><em>{a.maanden >= 12 ? `${a.uit12.toLocaleString("nl-NL")} per jaar` : `${a.uitTotaal.toLocaleString("nl-NL")} in ${a.maanden} mnd`}</em></span>
              </li>
            );
          })}
        </ol>
      )}
      {lijst.length > aantal && <button type="button" className="knop knop-zacht mt-meer" onClick={() => setAantal(aantal + 60)}>Meer tonen ({lijst.length - aantal} over)</button>}
      <p className="hint">Telt alleen de uitgaande mutaties (UIT), zonder correcties en tikfouten. "Per maand" is het gemiddelde van de laatste 12 maanden, of van de hele periode als een onderdeel korter in gebruik is. Bron: {m.bestand}.</p>
    </>
  );
}
