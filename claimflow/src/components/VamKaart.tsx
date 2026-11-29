import { useState } from "react";
import type { Claim } from "../lib/types";
import { useStore } from "../state/Store";
import { datum } from "../lib/format";
import { VAM_KLEUR, VAM_KORT, VAM_TEKST, leesVamMail, vamVan, wachtOpVam, type VamSoort } from "../lib/vam";
import { Icon } from "./Icon";

const UITLEG: Record<VamSoort, string> = {
  retour: "Stuur het onderdeel terug naar de leverancier.",
  vernietigen: "Het onderdeel hoeft niet terug en mag weg.",
  bewaren: "Bewaar het onderdeel tot de leverancier erom vraagt.",
  info: "VAM wil meer informatie voordat ze beslissen.",
};

/** The VAM's answer for this claim: shows the decision, and lets the work planner paste the VAM e-mail so Flow reads it. */
export function VamKaart({ claim }: { claim: Claim }) {
  const { magBewerken, notitie } = useStore();
  const [mail, setMail] = useState("");
  const [open, setOpen] = useState(false);
  const [bezig, setBezig] = useState(false);
  const v = vamVan(claim);
  const wacht = wachtOpVam(claim);
  const herkend = leesVamMail(mail);
  const sla = async (s: VamSoort) => {
    setBezig(true);
    const stuk = mail.trim().replace(/\s+/g, " ").slice(0, 180);
    await notitie(claim.id, stuk ? `${VAM_TEKST[s]} · uit mail: “${stuk}${mail.trim().length > 180 ? "…" : ""}”` : VAM_TEKST[s]);
    setBezig(false); setMail(""); setOpen(false);
  };
  return (
    <section className="kaart vam-kaart">
      <h2 className="sectiekop">VAM-terugkoppeling</h2>
      {v && v.soort !== "info" ? (
        <div className="vam-besluit" style={{ ["--k" as string]: VAM_KLEUR[v.soort] }}>
          <span className="vam-ic" aria-hidden="true"><Icon naam="vink" maat={18} /></span>
          <span><b>{VAM_KORT[v.soort]}</b><small>{UITLEG[v.soort]} · {datum(v.d)}</small></span>
        </div>
      ) : (
        <div className="vam-besluit vam-wacht" style={{ ["--k" as string]: VAM_KLEUR.info }}>
          <span className="vam-ic" aria-hidden="true"><Icon naam="klok" maat={18} /></span>
          <span><b>{v?.soort === "info" ? "VAM vraagt informatie" : wacht ? "Wacht op VAM" : "Nog geen terugkoppeling"}</b>
            <small>{v?.soort === "info" ? `${UITLEG.info} · ${datum(v.d)}` : "Plak de mail van VAM hieronder, dan zet Flow het goed."}</small></span>
        </div>
      )}
      {magBewerken && (!open ? (
        <button type="button" className="vam-plak" onClick={() => setOpen(true)}><Icon naam="mail" maat={16} /> {v ? "Nieuwe mail van VAM plakken" : "Mail van VAM plakken"}</button>
      ) : (
        <div className="vam-invoer">
          <textarea rows={4} value={mail} onChange={(e) => setMail(e.target.value)} placeholder="Plak hier de tekst uit de mail van VAM…" autoFocus aria-label="Mail van VAM" />
          {mail.trim() && (herkend
            ? <p className="vam-herkend" style={{ ["--k" as string]: VAM_KLEUR[herkend] }}><span className="vam-orb" aria-hidden="true" /><span>Flow leest: <b>{VAM_KORT[herkend]}</b> · tik op de gekleurde knop om op te slaan</span></p>
            : <p className="vam-herkend vam-niet"><span className="vam-orb" aria-hidden="true" /><span>Flow herkent het niet zeker. Kies zelf hieronder.</span></p>)}
          <div className="vam-keus">
            {(Object.keys(VAM_KORT) as VamSoort[]).map((s) => (
              <button key={s} type="button" disabled={bezig} className={herkend === s ? "aan" : ""} style={{ ["--k" as string]: VAM_KLEUR[s] }} onClick={() => sla(s)}>
                <i />{VAM_KORT[s]}
              </button>
            ))}
          </div>
          <button type="button" className="vam-annuleer" onClick={() => { setOpen(false); setMail(""); }}>Annuleren</button>
        </div>
      ))}
    </section>
  );
}
