import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../state/Store";
import { datumOntbreekt, doorlooptijd, isOpen, overTermijn, perLeverancier, som, statusVan } from "../lib/claims";
import { dezeMaand, euroKort, isPeriode, meervoud, periodKort } from "../lib/format";
import { download, naarCsv } from "../lib/export";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop } from "../components/ui";
import { LevAvatar } from "./Leveranciers";
import { TeamPerMaand } from "../components/Team";

export function Rapportage() {
  const { actief, inst } = useStore();
  const jaren = useMemo(() => [...new Set(actief.map((c) => c.periode?.slice(0, 4)).filter((j): j is string => !!j && /^\d{4}$/.test(j)))].sort().reverse(), [actief]);
  const [jaar, setJaar] = useState("");
  const lijst = useMemo(() => actief.filter((c) => !jaar || c.periode?.startsWith(jaar)), [actief, jaar]);

  const open = lijst.filter(isOpen);
  const geh = lijst.filter((c) => statusVan(c) === "gehonoreerd");
  const afg = lijst.filter((c) => statusVan(c) === "afgewezen");
  const terug = som(geh), nog = som(open), totaal = som(lijst);
  const beoordeeld = geh.length + afg.length;
  const doorlopen = lijst.filter((c) => !c.uitbesteed).map(doorlooptijd).filter((d): d is number => d != null);
  const gemDoorloop = doorlopen.length ? Math.round(doorlopen.reduce((a, b) => a + b, 0) / doorlopen.length) : null;

  const maanden = useMemo(() => {
    const m = new Map<string, { terug: number; open: number; af: number }>();
    for (const c of lijst) {
      if (!isPeriode(c.periode)) continue;
      const e = m.get(c.periode!) || { terug: 0, open: 0, af: 0 };
      const b = Number(c.bedrag) || 0;
      if (isOpen(c)) e.open += b; else if (statusVan(c) === "gehonoreerd") e.terug += b; else e.af += b;
      m.set(c.periode!, e);
    }
    return [...m.entries()].sort(([a], [b]) => a.localeCompare(b)).slice(-12);
  }, [lijst]);
  const max = Math.max(1, ...maanden.map(([, v]) => v.terug + v.open + v.af));

  const terugkerend = useMemo(() => {
    const m = new Map<string, { naam: string; n: number; bedrag: number }>();
    for (const c of lijst) {
      const naam = (c.type || c.onderdeel || "").trim();
      if (!naam) continue;
      const k = naam.toLowerCase().replace(/\s+/g, " ");
      const e = m.get(k) || { naam, n: 0, bedrag: 0 };
      e.n++; e.bedrag += Number(c.bedrag) || 0;
      m.set(k, e);
    }
    return [...m.values()].filter((e) => e.n > 1).sort((a, b) => b.n - a.n || b.bedrag - a.bedrag).slice(0, 8);
  }, [lijst]);
  const levs = perLeverancier(lijst);

  return (
    <div className="pagina">
      <PaginaKop boven={jaar ? `Jaar ${jaar}` : "Alle jaren"} titel="Rapportage">
        <select className="pil pil-select" value={jaar} onChange={(e) => setJaar(e.target.value)} aria-label="Jaar">
          <option value="">Alle jaren</option>
          {jaren.map((j) => <option key={j} value={j}>{j}</option>)}
        </select>
        <Link to="/rapport" className="knop knop-rood"><Icon naam="document" maat={18} /> Maandrapport</Link>
        <button type="button" className="knop knop-zacht" aria-label="Exporteren als CSV" onClick={() => download(`garantieclaims-${jaar || "alles"}-${dezeMaand()}.csv`, naarCsv(lijst), "text/csv;charset=utf-8")}>
          <Icon naam="download" maat={18} /> <span className="alleen-desktop">CSV</span>
        </button>
      </PaginaKop>

      {lijst.some(datumOntbreekt) && (
        <Link to="/datums" className="melding melding-oker melding-link">
          <Icon naam="agenda" />
          <div><b>{meervoud(lijst.filter(datumOntbreekt).length, "claim mist", "claims missen")} een datum</b><span>Daardoor kloppen de doorlooptijd en de termijnen niet helemaal. Vul ze aan →</span></div>
        </Link>
      )}

      {lijst.length === 0 ? <Leeg titel="Nog geen cijfers" tekst="Zodra er claims zijn, verschijnt hier het overzicht." /> : (
        <>
          <section className="rp-kpi">
            <div className="rp-k rp-hoofd"><small>Teruggehaald</small><b>{euroKort(terug)}</b><span>{terug + nog ? Math.round((terug / (terug + nog)) * 100) : 0}% van {euroKort(terug + nog)} is binnen</span></div>
            <div className="rp-k"><small>Nog open</small><b className="rp-rood">{euroKort(nog)}</b><span>{meervoud(open.length, "claim", "claims")}</span></div>
            <div className="rp-k"><small>Honorering</small><b className="rp-groen">{beoordeeld ? `${Math.round((geh.length / beoordeeld) * 100)}%` : "—"}</b><span>{geh.length} van {beoordeeld} beoordeeld</span></div>
            <div className="rp-k"><small>Doorlooptijd</small><b>{gemDoorloop != null ? `${gemDoorloop} d` : "—"}</b><span>gemiddeld tot besluit</span></div>
          </section>

          <section className="kaart rp-grafiek">
            <div className="rp-kop"><div><h2 className="sectiekop">Geld per maand</h2><p>Laatste {maanden.length} {maanden.length === 1 ? "maand" : "maanden"} · {euroKort(totaal)} geclaimd · {meervoud(lijst.filter((c) => overTermijn(c, inst.dagen)).length, "claim", "claims")} over termijn</p></div>
              <div className="legenda"><span><i className="s-terug" />Teruggehaald</span><span><i className="s-open" />Open</span><span><i className="s-af" />Afgewezen</span></div></div>
            <div className="rp-staven" role="img" aria-label="Bedrag per maand: teruggehaald, open en afgewezen">
              {maanden.map(([p, v]) => {
                const t = v.terug + v.open + v.af;
                return (
                  <div key={p} className="rp-maand" title={`${periodKort(p)}: ${euroKort(v.terug)} terug, ${euroKort(v.open)} open, ${euroKort(v.af)} afgewezen`}>
                    <em>{t ? euroKort(t) : ""}</em>
                    <div className="rp-staaf" style={{ height: `${Math.max(2, (t / max) * 100)}%` }}>
                      <i className="s-af" style={{ flex: v.af || 0 }} /><i className="s-open" style={{ flex: v.open || 0 }} /><i className="s-terug" style={{ flex: v.terug || 0 }} />
                    </div>
                    <span>{periodKort(p).split(" ")[0]}</span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="kaart rp-lev">
            <h2 className="sectiekop">Per leverancier</h2>
            <div className="rp-lev-lijst">
              {levs.slice(0, 10).map((s) => {
                const hon = s.gehN + s.afgN ? Math.round((s.gehN / (s.gehN + s.afgN)) * 100) : null;
                return (
                  <Link key={s.naam} to={`/leveranciers/${encodeURIComponent(s.naam)}`} className="rp-lev-r">
                    <LevAvatar naam={s.naam} />
                    <span className="rp-lev-n"><b>{s.naam}</b><small>{meervoud(s.n, "claim", "claims")}{s.openN ? ` · ${s.openN} open` : ""}{s.doorloop != null ? ` · ${s.doorloop} d` : ""}</small></span>
                    <span className="rp-lev-balk"><i style={{ width: `${Math.max(4, (s.totaal / Math.max(1, ...levs.map((x) => x.totaal))) * 100)}%` }} /></span>
                    <b className="rp-lev-b">{euroKort(s.totaal)}</b>
                    <span className={`rp-hon${hon == null ? "" : hon >= 80 ? " goed" : hon >= 60 ? " mid" : " laag"}`}>{hon == null ? "—" : `${hon}%`}</span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="kaart ranglijst-kaart">
            <h2 className="sectiekop">Teamresultaat per maand</h2>
            <TeamPerMaand />
          </section>

          <div className="rapport-raster">
            <section className="kaart">
              <h2 className="sectiekop">Terugkerende onderdelen</h2>
              {terugkerend.length === 0 ? <p className="t-zacht">Geen onderdeel komt vaker dan één keer voor.</p> : (
                <ol className="ranglijst">
                  {terugkerend.map((t) => (
                    <li key={t.naam}><b>{t.naam}</b><span className="mono">{t.n}× · {euroKort(t.bedrag)}</span>
                      <i style={{ width: `${(t.n / terugkerend[0].n) * 100}%` }} /></li>
                  ))}
                </ol>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
