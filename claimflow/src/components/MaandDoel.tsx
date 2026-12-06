import { useMemo } from "react";
import { useStore } from "../state/Store";
import { geclaimdPerMaand, maandDoelAuto } from "../lib/team";
import { dezeMaand, euroKort } from "../lib/format";

const MIJLPALEN = [
  { naam: "Brons", deel: 0.25 },
  { naam: "Zilver", deel: 0.5 },
  { naam: "Goud", deel: 0.75 },
  { naam: "Doel", deel: 1 },
];
const MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

/** Month goal as one slim bar at the top of Home: claimed this month against the goal, with milestone dots. */
export function MaandDoel() {
  const { actief, inst } = useStore();
  const nu = dezeMaand();
  const per = useMemo(() => geclaimdPerMaand(actief), [actief]);
  const auto = useMemo(() => maandDoelAuto(actief), [actief]);
  const doel = inst.doelMaand || auto;
  const totaal = per.get(nu)?.bedrag || 0;
  const pct = Math.round((totaal / doel) * 100);
  const volgende = MIJLPALEN.find((p) => totaal < p.deel * doel);
  const maand = MAAND[Number(nu.slice(5, 7)) - 1];

  return (
    <section className={`kd${volgende ? "" : " kd-gehaald"}`} aria-label={`Maanddoel ${maand}${inst.doelMaand ? "" : " (automatisch)"}`}>
      <span className="kd-lab">Maanddoel {maand}</span>
      <b className="kd-bd">{euroKort(totaal)}<small>van {euroKort(doel)}</small></b>
      <div className="kd-weg" role="progressbar" aria-label="Maanddoel" aria-valuenow={Math.min(100, pct)} aria-valuemin={0} aria-valuemax={100}>
        <i className="kd-vul" style={{ width: `${Math.min(100, pct)}%` }} />
        {MIJLPALEN.map((p) => (
          <span key={p.naam} className={`kd-mp${totaal >= p.deel * doel ? " ok" : ""}`} style={{ left: `${p.deel * 100}%` }} title={`${p.naam}: ${euroKort(p.deel * doel)}`}>
            {totaal >= p.deel * doel ? "✓" : ""}
          </span>
        ))}
      </div>
      {volgende
        ? <span className="kd-tip">Nog <b>{euroKort(volgende.deel * doel - totaal)}</b> tot {volgende.naam === "Doel" ? "doel" : volgende.naam}</span>
        : <span className="kd-pct">{pct}% · gehaald</span>}
    </section>
  );
}
