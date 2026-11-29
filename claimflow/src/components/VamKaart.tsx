import { useState } from "react";
import type { Claim } from "../lib/types";
import { useStore } from "../state/Store";
import { datum } from "../lib/format";
import { VAM_KLEUR, VAM_KORT, VAM_TEKST, vamVan, wachtOpVam, type VamSoort } from "../lib/vam";
import { Icon } from "./Icon";

const UITLEG: Record<VamSoort, string> = {
  retour: "Stuur het onderdeel terug naar de leverancier.",
  vernietigen: "Het onderdeel hoeft niet terug en mag weg.",
  bewaren: "Bewaar het onderdeel tot de leverancier erom vraagt.",
  info: "VAM wil meer informatie voordat ze beslissen.",
};

/** The VAM's decision for this claim; the work planner records it with one tap. */
export function VamKaart({ claim }: { claim: Claim }) {
  const { magBewerken, notitie } = useStore();
  const [bezig, setBezig] = useState(false);
  const [wijzig, setWijzig] = useState(false);
  const v = vamVan(claim);
  const wacht = wachtOpVam(claim);
  const besloten = v && v.soort !== "info";
  const sla = async (s: VamSoort) => { setBezig(true); await notitie(claim.id, VAM_TEKST[s]); setBezig(false); setWijzig(false); };
  return (
    <section className="kaart vam-kaart">
      <h2 className="sectiekop">VAM-terugkoppeling</h2>
      {besloten ? (
        <div className="vam-besluit" style={{ ["--k" as string]: VAM_KLEUR[v.soort] }}>
          <span className="vam-ic" aria-hidden="true"><Icon naam="vink" maat={18} /></span>
          <span><b>{VAM_KORT[v.soort]}</b><small>{UITLEG[v.soort]} · {datum(v.d)}</small></span>
        </div>
      ) : (
        <div className="vam-besluit vam-wacht" style={{ ["--k" as string]: VAM_KLEUR.info }}>
          <span className="vam-ic" aria-hidden="true"><Icon naam="klok" maat={18} /></span>
          <span><b>{v?.soort === "info" ? "VAM vraagt informatie" : wacht ? "Wacht op VAM" : "Nog geen terugkoppeling"}</b>
            <small>{v?.soort === "info" ? `${UITLEG.info} · ${datum(v.d)}` : "Tik hieronder wat VAM heeft besloten."}</small></span>
        </div>
      )}
      {magBewerken && (besloten && !wijzig
        ? <button type="button" className="vam-annuleer" onClick={() => setWijzig(true)}>Ander besluit vastleggen</button>
        : <div className="vam-keus">
            {(Object.keys(VAM_KORT) as VamSoort[]).map((s) => (
              <button key={s} type="button" disabled={bezig} className={v?.soort === s ? "aan" : ""} style={{ ["--k" as string]: VAM_KLEUR[s] }} onClick={() => sla(s)}><i />{VAM_KORT[s]}</button>
            ))}
          </div>)}
    </section>
  );
}
