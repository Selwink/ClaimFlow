import { Link, useParams } from "react-router-dom";
import { useMemo } from "react";
import { useStore } from "../state/Store";
import { levKleur, levLetters, overTermijn, perLeverancier, statusVan } from "../lib/claims";
import { euroKort, meervoud } from "../lib/format";
import { ClaimKaarten, ClaimTabel, sorteer } from "../components/ClaimLijst";
import { Icon } from "../components/Icon";
import { Kpi, Leeg, PaginaKop } from "../components/ui";
import { useBreed } from "../lib/useBreed";
import { logoVan } from "../lib/levlogo";

export const LevAvatar = ({ naam, groot }: { naam: string; groot?: boolean }) => (
  groot && logoVan(naam) ? <span className={`levavatar levavatar-logo${groot ? " levavatar-groot" : ""}`} aria-hidden="true"><img src={logoVan(naam)!} alt="" /></span>
    : <span className={`levavatar${groot ? " levavatar-groot" : ""}`} style={{ background: levKleur(naam) }} aria-hidden="true">{levLetters(naam)}</span>
);

export function Leveranciers() {
  const { actief, inst } = useStore();
  const stats = useMemo(() => perLeverancier(actief), [actief]);
  // score 0–100: mostly how often claims are honoured, minus claims stuck past the deadline
  const scores = useMemo(() => {
    const m = new Map<string, number | null>();
    for (const s of stats) {
      const eigen = actief.filter((c) => ((c.leverancier || "").trim() || "Zonder leverancier") === s.naam);
      const laat = eigen.filter((c) => overTermijn(c, inst.dagen)).length, beoordeeld = s.gehN + s.afgN;
      m.set(s.naam, beoordeeld || s.openN ? Math.max(5, Math.min(99, Math.round((beoordeeld ? s.gehN / beoordeeld : .7) * 70 + (1 - laat / Math.max(1, s.openN)) * 30))) : null);
    }
    return m;
  }, [stats, actief, inst.dagen]);
  const bedragNaar = (st: string) => { const m = new Map<string, number>(); for (const c of actief) if (statusVan(c) === st) { const n = (c.leverancier || "").trim() || "Zonder leverancier"; m.set(n, (m.get(n) || 0) + (Number(c.bedrag) || 0)); } return m; };
  const betaald = useMemo(() => bedragNaar("gehonoreerd"), [actief]); // eslint-disable-line react-hooks/exhaustive-deps
  const afgewezen = useMemo(() => bedragNaar("afgewezen"), [actief]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = (a: number, t: number) => (t ? Math.round((a / t) * 100) : 0);
  const gesorteerd = [...stats].sort((a, b) => b.totaal - a.totaal);
  const doorl = stats.map((x) => x.doorloop).filter((d): d is number => d != null);
  const gehT = stats.reduce((t, x) => t + x.gehN, 0), beoT = stats.reduce((t, x) => t + x.gehN + x.afgN, 0), openT = stats.reduce((t, x) => t + x.open, 0);
  return (
    <div className="pagina">
      <PaginaKop boven={meervoud(stats.length, "leverancier", "leveranciers")} titel="Leveranciers" />
      {stats.length > 0 && <section className="lv-top">
        <div className="lv-k pet"><small>Gem. besluit</small><b>{doorl.length ? `${Math.round(doorl.reduce((x, y) => x + y, 0) / doorl.length)} dagen` : "—"}</b></div>
        <div className="lv-k gr"><small>Honorering</small><b>{beoT ? `${Math.round((gehT / beoT) * 100)}%` : "—"}</b></div>
        <div className="lv-k bor"><small>Open</small><b>{euroKort(openT)}</b></div>
      </section>}
      {stats.length === 0 ? <Leeg titel="Nog geen leveranciers" /> : (
        <div className="levraster">
          {gesorteerd.map((s) => {
            return (
              <Link key={s.naam} to={`/leveranciers/${encodeURIComponent(s.naam)}`} className="levkaart">
                <div className="levkaart-kop"><LevAvatar naam={s.naam} /><span className="levkaart-naam"><b>{s.naam}</b>{scores.get(s.naam) != null && <span className={`lev-score ${scores.get(s.naam)! >= 80 ? "goed" : scores.get(s.naam)! >= 60 ? "mid" : "laag"}`} title="Score: honorering en claims op tijd">● score {scores.get(s.naam)}</span>}</span><Icon naam="verder" maat={18} /></div>
                <div className="levkaart-geld"><span>Totaal</span><b>{euroKort(s.totaal)}</b><small className={s.open ? "t-rood" : undefined}>{euroKort(s.open)} open</small></div>
                <div className="lv-balk" aria-label={`Betaald ${pct(betaald.get(s.naam) || 0, s.totaal)}%, open ${pct(s.open, s.totaal)}%`}>
                  <i className="g" style={{ width: `${pct(betaald.get(s.naam) || 0, s.totaal)}%` }} /><i className="o" style={{ width: `${pct(s.open, s.totaal)}%` }} /><i className="a" style={{ width: `${pct(afgewezen.get(s.naam) || 0, s.totaal)}%` }} />
                </div>
                <div className="lv-onder"><span>{meervoud(s.n, "claim", "claims")}{s.doorloop != null ? ` · gem. ${s.doorloop} d` : ""}</span><span>{pct(betaald.get(s.naam) || 0, s.totaal)}% betaald · {pct(s.open, s.totaal)}% open</span></div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function LeverancierDetail() {
  const { naam = "" } = useParams();
  const { actief, inst } = useStore();
  const breed = useBreed();
  const lijst = useMemo(() => actief.filter((c) => ((c.leverancier || "").trim() || "Zonder leverancier") === naam), [actief, naam]);
  const s = perLeverancier(lijst)[0];
  if (!s) return <div className="pagina"><Leeg titel="Leverancier niet gevonden"><Link className="knop knop-zacht" to="/leveranciers">Alle leveranciers</Link></Leeg></div>;
  const beoordeeld = s.gehN + s.afgN;
  const gesorteerd = sorteer(lijst, { veld: "dagen", omhoog: false });
  return (
    <div className="pagina">
      <Link to="/leveranciers" className="terugknop terugknop-donker"><Icon naam="terug" maat={18} /> Leveranciers</Link>
      <PaginaKop boven={inst.uitbesteedLev.includes(naam) ? "Uitbesteed" : "Leverancier"} titel={<span className="lev-titel"><LevAvatar naam={naam} groot />{naam}</span>}>
        <Link className="knop knop-zacht" to={`/claims?lev=${encodeURIComponent(naam)}`}><Icon naam="lijst" maat={18} /> In claimlijst</Link>
      </PaginaKop>
      <section className="kpi-rij kpi-rij-4">
        <Kpi donker label="Open" waarde={euroKort(s.open)} sub={meervoud(s.openN, "claim", "claims")} />
        <Kpi label="Totaal" waarde={euroKort(s.totaal)} sub={meervoud(s.n, "claim", "claims")} />
        <Kpi label="Honorering" waarde={beoordeeld ? `${Math.round((s.gehN / beoordeeld) * 100)}%` : "—"} toon="turk" sub={`${s.gehN} gehonoreerd · ${s.afgN} afgewezen`} />
        <Kpi label="Doorlooptijd" waarde={s.doorloop != null ? `${s.doorloop} d` : "—"} sub={s.oudste ? `oudste open: ${s.oudste} d` : "geen open claims"} toon={s.oudste >= inst.dagen ? "rood" : undefined} />
      </section>
      {breed ? <ClaimTabel claims={gesorteerd} termijn={inst.dagen} /> : <ClaimKaarten claims={gesorteerd} termijn={inst.dagen} />}
    </div>
  );
}
