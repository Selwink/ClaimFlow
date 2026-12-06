import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../state/Store";
import { geclaimdPerMaand, maandDoelAuto, vorigeMaand } from "../lib/team";
import { dezeMaand, euroKort } from "../lib/format";

const MIJLPALEN = [
  { naam: "Brons", deel: 0.25, ic: "★" },
  { naam: "Zilver", deel: 0.5, ic: "★" },
  { naam: "Goud", deel: 0.75, ic: "★" },
  { naam: "Doel", deel: 1, ic: "🏆" },
];
const MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

/** Month goal at the top of Home: what the team claimed this month, with bronze/silver/gold milestones on the way. */
export function MaandDoel() {
  const { actief, inst, magBewerken } = useStore();
  const nu = dezeMaand();
  const per = useMemo(() => geclaimdPerMaand(actief), [actief]);
  const auto = useMemo(() => maandDoelAuto(actief), [actief]);
  const doel = inst.doelMaand || auto;
  const deze = per.get(nu) || { bedrag: 0, aantal: 0 };
  const vorige = per.get(vorigeMaand(nu))?.bedrag || 0;
  const totaal = deze.bedrag;
  const pct = Math.round((totaal / doel) * 100);
  const deel = Math.min(1, totaal / doel);
  const volgende = MIJLPALEN.find((p) => totaal < p.deel * doel);
  const jaar = Number(nu.slice(0, 4)), m = Number(nu.slice(5, 7));
  const eind = new Date(jaar, m, 0, 23, 59);
  const dagenOver = Math.max(0, Math.ceil((eind.getTime() - Date.now()) / 864e5));
  const vorigeNaam = MAAND[(m + 10) % 12];

  return (
    <section className={`kd${volgende ? "" : " kd-gehaald"}`} aria-labelledby="kd-kop">
      <div className="kd-kop">
        <span className="kd-lab" id="kd-kop">Maanddoel · {MAAND[m - 1]}{inst.doelMaand ? null : <i className="kd-auto"> · automatisch</i>}</span>
        {magBewerken && <Link to="/beheer" className="kd-aan">Doel aanpassen</Link>}
      </div>
      <b className="kd-groot">{euroKort(totaal)} <small>van {euroKort(doel)}</small>{pct >= 100 && <span className="kd-pct">{pct}%</span>}</b>
      <div className="kd-weg" role="progressbar" aria-label="Maanddoel" aria-valuenow={Math.min(100, pct)} aria-valuemin={0} aria-valuemax={100}>
        <i className="kd-vul" style={{ width: `${deel * 100}%` }} />
        {MIJLPALEN.map((p) => (
          <span key={p.naam} className={`kd-mp${totaal >= p.deel * doel ? " ok" : ""}`} style={{ left: `${p.deel * 100}%` }}>
            {totaal >= p.deel * doel ? "✓" : p.ic}<em>{p.naam}</em><u>{euroKort(p.deel * doel)}</u>
          </span>
        ))}
      </div>
      <div className="kd-mnd">
        <div className="act"><b>{deze.aantal}</b><span>{deze.aantal === 1 ? "claim" : "claims"}</span></div>
        <div><b>{euroKort(vorige)}</b><span>{vorigeNaam}</span></div>
        <div><b>{dagenOver}</b><span>{dagenOver === 1 ? "dag" : "dagen"} nog</span></div>
      </div>
      <p className="kd-hint">
        {volgende
          ? <>Nog <b>{euroKort(volgende.deel * doel - totaal)}</b> tot {volgende.naam === "Doel" ? "het maanddoel" : volgende.naam}.</>
          : <><b>Maanddoel gehaald!</b> {totaal > doel ? <>{euroKort(totaal - doel)} boven het doel. </> : null}Mooi werk, team.</>}
      </p>
    </section>
  );
}
