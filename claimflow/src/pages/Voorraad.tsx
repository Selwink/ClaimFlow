import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../state/Store";
import { bewaarVoorraadTeam, haalVoorraadTeam } from "../lib/api";
import { bewaarMutaties, type Mutaties as MutT } from "../lib/voorraad";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop } from "../components/ui";
import { useToast } from "../state/Toast";
import { Mutaties } from "./Mutaties";
import { perMaand, laadMutaties, bewaarVoorraad, laadVoorraad, leesVoorraad, type Voorraad as VoorraadT, type VoorraadArtikel } from "../lib/voorraad";

type Filter = "alle" | "niet" | "herg";
export const letters = (s: string) => { const w = s.replace(/\b(b\.?v|n\.?v|bv|nv)\b\.?/gi, "").replace(/\b(nederland|medical|group)\b/gi, "").replace(/[^A-Za-z0-9 &-]/g, " ").trim().split(/[\s-]+/).filter(Boolean); return (w.length > 1 ? w[0][0] + w[1][0] : (w[0] || "?").slice(0, 2)).toUpperCase(); };
export const kleur = (s: string) => ["#0D6F82", "#9E1B1F", "#3E4A66", "#2E7D57", "#7A5E2A", "#5A3E8E"][[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 6];

/** Stock: the Medux "Mijn voorraadinstellingen" export, read in on this device. */
export function Voorraad() {
  const toast = useToast();
  const { magBewerken } = useStore();
  const [v, setV] = useState<VoorraadT | null>(() => laadVoorraad());
  const [mutVersie, setMutVersie] = useState(0);
  // the team copy (stored behind the login) wins when it is newer than what this device has
  useEffect(() => {
    let weg = false;
    haalVoorraadTeam().then((r) => {
      if (weg) return;
      const inst = r.inst as VoorraadT | null, mut = r.mut as MutT | null;
      if (inst?.artikelen?.length && (!v || inst.ingelezen > v.ingelezen)) { bewaarVoorraad(inst); setV(inst); }
      if (mut?.artikelen?.length) { const lok = laadMutaties(); if (!lok || mut.ingelezen > lok.ingelezen) { bewaarMutaties(mut); setMutVersie((n) => n + 1); } }
    }).catch(() => undefined);
    return () => { weg = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [zoek, setZoek] = useState("");
  const [filter, setFilter] = useState<Filter>("alle");
  const [lev, setLev] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<"inst" | "mut">("inst");
  const kies = useRef<HTMLInputElement>(null);
  // usage from the Mutaties tab, to show next to min/max
  const verbruik = useMemo(() => new Map((laadMutaties()?.artikelen || []).map((x) => [x.nr, perMaand(x)])), [mutVersie, tab]); // eslint-disable-line react-hooks/exhaustive-deps

  const leesIn = async (f?: File) => {
    if (!f) return;
    try {
      const artikelen = leesVoorraad(await f.text());
      if (!artikelen.length) throw new Error("leeg");
      const nieuw = { artikelen, bestand: f.name, ingelezen: new Date().toISOString() };
      bewaarVoorraad(nieuw); setV(nieuw);
      if (magBewerken) { try { await bewaarVoorraadTeam("inst", nieuw); toast(`${artikelen.length} artikelen ingelezen en opgeslagen voor het team`); } catch { toast(`${artikelen.length} artikelen ingelezen (alleen op dit apparaat: opslaan voor het team lukte niet)`); } }
      else toast(`${artikelen.length} artikelen ingelezen`);
    } catch { toast("Dit bestand kon niet gelezen worden. Kies de CSV-export uit Medux."); }
  };

  const a = v?.artikelen || [];
  const leveranciers = useMemo(() => [...new Set(a.map((x) => x.leverancier))].sort((x, y) => x.localeCompare(y)), [a]);
  const z = zoek.trim().toLowerCase();
  const lijst = a.filter((x) => (filter === "alle" || (filter === "niet" ? !x.leverbaar : x.status !== "Nieuw")) && (!lev || x.leverancier === lev)
    && (!z || `${x.nr} ${x.omschrijving} ${x.leverancier}`.toLowerCase().includes(z)));
  const groepen = useMemo(() => {
    const m = new Map<string, VoorraadArtikel[]>();
    lijst.forEach((x) => m.set(x.leverancier, [...(m.get(x.leverancier) || []), x]));
    return [...m.entries()].sort((p, q) => q[1].length - p[1].length);
  }, [lijst]);
  const niet = a.filter((x) => !x.leverbaar).length, herg = a.filter((x) => x.status !== "Nieuw").length;

  const invoer = <input ref={kies} type="file" accept=".csv,text/csv" hidden onChange={(e) => { void leesIn(e.target.files?.[0]); e.target.value = ""; }} />;

  const tabs = (
    <nav className="wp-tabs vr-tabs" aria-label="Voorraden">
      <button type="button" className={tab === "inst" ? "aan" : ""} onClick={() => setTab("inst")}>Min / max</button>
      <button type="button" className={tab === "mut" ? "aan" : ""} onClick={() => setTab("mut")}>Mutaties</button>
    </nav>
  );
  if (tab === "mut") return (<div className="pagina vr"><PaginaKop boven="Onderdelen" titel="Voorraden" />{tabs}<Mutaties key={mutVersie} /></div>);
  if (!v) return (
    <div className="pagina vr">
      <PaginaKop boven="Onderdelen" titel="Voorraden" />{tabs}
      <section className="vr-leeg">
        <span className="vr-leeg-ic"><Icon naam="upload" maat={28} /></span>
        <h2>Lees je voorraad in</h2>
        <p>Download in Medux <b>Mijn voorraadinstellingen</b> als CSV en kies het bestand hier. Je ziet dan per leverancier wat er op voorraad hoort te liggen, wat niet leverbaar is en wat hergebruikt is.</p>
        {magBewerken && <button type="button" className="knop knop-rood" onClick={() => kies.current?.click()}><Icon naam="upload" maat={18} /> CSV kiezen</button>}
        <small>{magBewerken ? "Daarna ziet het hele team het meteen, zonder zelf iets te kiezen." : "Een beheerder kan de voorraad voor het hele team inlezen."}</small>
        {invoer}
      </section>
    </div>
  );

  return (
    <div className="pagina vr">
      <PaginaKop boven={`Onderdelen · ${new Date(v.ingelezen).toLocaleDateString("nl-NL", { day: "numeric", month: "long" })} ingelezen`} titel="Voorraden">
        {magBewerken && <button type="button" className="knop knop-zacht" onClick={() => kies.current?.click()}><Icon naam="vernieuw" maat={16} /> Nieuwe export</button>}
      </PaginaKop>
      {invoer}
      {tabs}
      <section className="vr-kpi">
        <button type="button" className={filter === "alle" ? "aan" : ""} onClick={() => setFilter("alle")}><small>Artikelen</small><b>{a.length}</b><span>{leveranciers.length} leveranciers</span></button>
        <button type="button" className={`vr-rood${filter === "niet" ? " aan" : ""}`} onClick={() => setFilter(filter === "niet" ? "alle" : "niet")}><small>Niet leverbaar</small><b>{niet}</b><span>tik om te tonen</span></button>
        <button type="button" className={`vr-pet${filter === "herg" ? " aan" : ""}`} onClick={() => setFilter(filter === "herg" ? "alle" : "herg")}><small>Hergebruikt</small><b>{herg}</b><span>of gereviseerd</span></button>
      </section>
      <div className="vr-zoek">
        <label><Icon naam="zoek" maat={18} /><input value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Artikel of nummer" aria-label="Zoek artikel" /></label>
        <select value={lev} onChange={(e) => setLev(e.target.value)} aria-label="Leverancier"><option value="">Alle leveranciers</option>{leveranciers.map((l) => <option key={l} value={l}>{l}</option>)}</select>
      </div>
      <p className="vr-telling">{lijst.length} van {a.length} artikelen{filter === "niet" ? " · niet leverbaar" : filter === "herg" ? " · hergebruikt" : ""}</p>
      {groepen.length === 0 ? <Leeg titel="Niets gevonden" tekst="Probeer een andere zoekterm of filter." /> : (
        <div className="vr-groepen">
          {groepen.map(([naam, items]) => {
            const dicht = open !== naam && !z && !lev && filter === "alle" && groepen.length > 1;
            return (
              <section key={naam} className="vr-groep">
                <button type="button" className="vr-gkop" onClick={() => setOpen(open === naam ? null : naam)} aria-expanded={!dicht}>
                  <span className="vr-av" style={{ background: kleur(naam) }}>{letters(naam)}</span>
                  <span className="vr-gnaam"><b>{naam}</b><small>{items.length} artikelen{items.some((x) => !x.leverbaar) ? ` · ${items.filter((x) => !x.leverbaar).length} niet leverbaar` : ""}</small></span>
                  <span className="vr-gsom"><small>min · max</small><b>{items.reduce((t, x) => t + x.min, 0)} · {items.reduce((t, x) => t + x.max, 0)}</b></span>
                  <Icon naam="verder" maat={16} />
                </button>
                {!dicht && (
                  <ul>
                    {items.map((x, i) => (
                      <li key={`${x.nr}-${i}`} className={x.leverbaar ? "" : "niet"}>
                        <span className="vr-t"><b>{x.omschrijving}</b><small>{x.nr}{x.status !== "Nieuw" ? ` · ${x.status}` : ""}</small></span>
                        <span className="vr-mm" title="Minimale en maximale voorraad"><i>min</i>{x.min}<i>max</i>{x.max}{verbruik.has(x.nr) && <><i>/mnd</i>±{(verbruik.get(x.nr)! >= 10 ? Math.round(verbruik.get(x.nr)!) : Math.round(verbruik.get(x.nr)! * 10) / 10).toLocaleString("nl-NL")}</>}</span>
                        {x.max > 0 && (verbruik.get(x.nr) || 0) > x.min && <em className="vr-pil vr-krap">Min krap</em>}
                        {!x.leverbaar && <em className="vr-pil">Niet leverbaar</em>}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      <p className="hint">Bron: {v.bestand}. Gedeeld met het team, alleen zichtbaar na inloggen.</p>
    </div>
  );
}
