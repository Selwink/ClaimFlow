import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../state/Store";
import { claimMaand } from "../lib/team";
import { dezeMaand, euroKort } from "../lib/format";

const MIJLPALEN = [
  { naam: "Brons", deel: 0.25, ic: "★" },
  { naam: "Zilver", deel: 0.5, ic: "★" },
  { naam: "Goud", deel: 0.75, ic: "★" },
  { naam: "Doel", deel: 1, ic: "🏆" },
];
const MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

/** Quarter goal: what the team claimed in the three months of this quarter, with bronze/silver/gold milestones on the way. */
export function KwartaalDoel() {
  const { actief, inst, magBewerken } = useStore();
  const nu = dezeMaand();
  const jaar = Number(nu.slice(0, 4)), m = Number(nu.slice(5, 7)), q = Math.floor((m - 1) / 3);
  const maanden = [0, 1, 2].map((i) => `${jaar}-${String(q * 3 + i + 1).padStart(2, "0")}`);
  const perMaand = useMemo(() => {
    const uit = new Map(maanden.map((k) => [k, 0]));
    for (const c of actief) {
      if (c.verwijderd) continue;
      const k = claimMaand(c);
      if (uit.has(k)) uit.set(k, (uit.get(k) || 0) + (Number(c.bedrag) || 0));
    }
    return uit;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actief, nu]);
  const doel = inst.kwartaaldoel || 9000;
  const totaal = [...perMaand.values()].reduce((a, b) => a + b, 0);
  const deel = Math.min(1, totaal / doel);
  const volgende = MIJLPALEN.find((p) => totaal < p.deel * doel);
  const eind = new Date(jaar, q * 3 + 3, 0);
  const dagenOver = Math.max(0, Math.ceil((eind.getTime() - Date.now()) / 864e5));

  return (
    <section className={`kd sh-rv${volgende ? "" : " kd-gehaald"}`} aria-labelledby="kd-kop">
      <div className="kd-kop">
        <span className="kd-lab" id="kd-kop">Kwartaaldoel · Q{q + 1} · {MAAND[q * 3].slice(0, 3)} – {MAAND[q * 3 + 2].slice(0, 3)}</span>
        {magBewerken && <Link to="/beheer" className="kd-aan">Doel aanpassen</Link>}
      </div>
      <b className="kd-groot">{euroKort(totaal)} <small>van {euroKort(doel)}</small></b>
      <div className="kd-weg" role="progressbar" aria-label="Kwartaaldoel" aria-valuenow={Math.round(deel * 100)} aria-valuemin={0} aria-valuemax={100}>
        <i className="kd-vul" style={{ width: `${deel * 100}%` }} />
        {MIJLPALEN.map((p) => (
          <span key={p.naam} className={`kd-mp${totaal >= p.deel * doel ? " ok" : ""}`} style={{ left: `${p.deel * 100}%` }}>
            {totaal >= p.deel * doel ? "✓" : p.ic}<em>{p.naam}</em><u>{euroKort(p.deel * doel)}</u>
          </span>
        ))}
      </div>
      <div className="kd-mnd">
        {maanden.map((k, i) => (
          <div key={k} className={k === nu ? "act" : k > nu ? "later" : ""}><b>{k > nu ? "—" : euroKort(perMaand.get(k) || 0)}</b><span>{MAAND[q * 3 + i]}</span></div>
        ))}
      </div>
      <p className="kd-hint">
        {volgende
          ? <>Nog <b>{euroKort(volgende.deel * doel - totaal)}</b> tot {volgende.naam === "Doel" ? "het kwartaaldoel" : volgende.naam}. Nog {dagenOver} {dagenOver === 1 ? "dag" : "dagen"} in dit kwartaal.</>
          : <><b>Kwartaaldoel gehaald!</b> Mooi werk, team.</>}
      </p>
    </section>
  );
}
