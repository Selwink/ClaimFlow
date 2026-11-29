import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../state/Store";
import { dagenOpen, isOpen, overTermijn, som, statusVan, titelVan, afgehandeldOp } from "../lib/claims";
import { euroKort, meervoud } from "../lib/format";
import { geclaimdDezeMaand, claimMaand } from "../lib/team";
import { werkbak } from "../lib/werkbak";
import { doorlooptijden, korteDatum, verwachtBinnen, wachtOpVam } from "../lib/vam";
import { VelaTwin } from "./VelaTwin";
import { NuDoen } from "./HuisDash";
import { ClaimKaarten } from "./ClaimLijst";
import { Icon } from "./Icon";

const DAGEN = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const Orb = ({ maat }: { maat: number }) => (
  <span className="fh-orb" style={{ width: maat, height: maat }} aria-hidden="true"><i className="fh-ring" /><i className="fh-ring b" /><i className="fh-r" /><i className="fh-k" /></span>
);

/** Home, rebuilt: Flow and the digital-twin chair on top, the numbers, then what to do, what waits on VAM and money underway. */
export function FlowHome() {
  const { actief, inst, naam, magBewerken } = useStore();
  const d = useMemo(() => {
    const jaar = new Date().getFullYear().toString();
    const taken = werkbak(actief, inst.dagen).filter((t) => t.bak !== "wacht");
    const vam = actief.filter(wachtOpVam);
    const open = actief.filter((c) => isOpen(c) && !c.uitbesteed);
    const onderweg = actief.filter((c) => isOpen(c) && statusVan(c) === "ingediend" && !c.uitbesteed);
    const laat = actief.filter((c) => overTermijn(c, inst.dagen)).sort((a, b) => (dagenOpen(b)?.dagen ?? 0) - (dagenOpen(a)?.dagen ?? 0));
    const geh = actief.filter((c) => statusVan(c) === "gehonoreerd").length, afg = actief.filter((c) => statusVan(c) === "afgewezen").length;
    const ditJaar = actief.filter((c) => (claimMaand(c) || afgehandeldOp(c) || "").slice(0, 4) === jaar);
    const door = doorlooptijden(actief);
    const geld = onderweg.map((c) => ({ c, v: verwachtBinnen(c, door) })).sort((a, b) => (a.v || "9").localeCompare(b.v || "9"));
    const laatste = [...actief].sort((a, b) => (b.bijgewerkt || b.datum || "").localeCompare(a.bijgewerkt || a.datum || "")).slice(0, 4);
    return { taken, vam, open, onderweg, laat, graad: geh + afg ? Math.round((geh / (geh + afg)) * 100) : null, jaarSom: som(ditJaar), jaar, geld, laatste };
  }, [actief, inst.dagen]);
  const gm = geclaimdDezeMaand(actief);
  const uur = new Date().getHours(), groet = uur < 6 ? "Goedenacht" : uur < 12 ? "Goedemorgen" : uur < 18 ? "Goedemiddag" : "Goedenavond";
  const voornaam = (naam || "").split(" ")[0];
  const vandaag = new Date();
  const eerst = d.laat[0];
  const flow = d.taken.length ? `${d.taken.length} ${d.taken.length === 1 ? "ding" : "dingen"} voor vandaag` : "Alles staat op schema";

  return (
    <section className="hd fhm" aria-label="Home">
      <div className="fhm-hero">
        <div className="fhm-tekst">
          <span className="fhm-ey">{DAGEN[vandaag.getDay()]} {vandaag.toLocaleDateString("nl-NL", { day: "numeric", month: "long" })} · {inst.vestiging || "Vestiging Meppel"}</span>
          <h1>{groet}{voornaam ? <>, <span className="fhm-irid">{voornaam}.</span></> : "."}</h1>
          <div className="fhm-flow"><Orb maat={46} /><span><small>Flow · vandaag</small><b>{flow}{d.vam.length ? <>, <em>{d.vam.length} {d.vam.length === 1 ? "wacht" : "wachten"} op VAM</em></> : null}</b></span></div>
          <p className="fhm-sub">{d.onderweg.length ? <>{euroKort(som(d.onderweg))} onderweg bij leveranciers · </> : null}{euroKort(gm.bedrag)} geclaimd deze maand</p>
          <div className="fhm-knoppen">
            <a href="#nu" className="fhm-btn">Wat moet nu <Icon naam="pijl" maat={18} /></a>
            {magBewerken && <Link to="/nieuw" className="fhm-btn lt"><Icon naam="plus" maat={18} /> Nieuwe claim</Link>}
          </div>
        </div>
        <div className="fhm-beeld">
          <div className="fhm-vlak" aria-hidden="true" />
          <VelaTwin className="fhm-stoel" />
          {eerst
            ? <Link to={`/claims/${eerst.id}`} className="fhm-call c1"><b className="r">● {titelVan(eerst)}</b><span>{(dagenOpen(eerst)?.dagen ?? 0) - inst.dagen} dagen over de termijn</span></Link>
            : <span className="fhm-call c1"><b className="g">● Alles binnen termijn</b><span>{meervoud(d.open.length, "open claim", "open claims")}</span></span>}
          <Link to="/claims?tab=vam" className="fhm-call c2"><b className="p">● {d.vam.length ? `${d.vam.length} wacht op VAM` : "Geen VAM-vragen"}</b><span>{d.vam.length ? "plak de mail zodra die binnen is" : "alles teruggekoppeld"}</span></Link>
        </div>
      </div>

      <div className="fhm-kpi">
        <Link to="/claims?tab=open"><small>Open</small><b>{d.open.length}</b><em>in behandeling</em></Link>
        <Link to="/claims"><small>Onderweg</small><b>{euroKort(som(d.onderweg))}</b><em>{meervoud(d.onderweg.length, "claim", "claims")} ingediend</em></Link>
        <Link to="/rapportage"><small>Deze maand</small><b>{euroKort(gm.bedrag)}</b><em>{meervoud(gm.aantal, "claim", "claims")}</em></Link>
        <Link to="/leveranciers"><small>Honorering</small><b>{d.graad ?? "—"}{d.graad != null ? "%" : ""}</b><em>{euroKort(d.jaarSom)} in {d.jaar}</em></Link>
      </div>

      <div className="fhm-grid">
        <div id="nu" className="fhm-nu"><NuDoen /></div>
        <div className="fhm-zij">
          <div className="fhm-kaart">
            <div className="fhm-kop"><b>Wacht op VAM</b><Link to="/claims?tab=vam">Alle →</Link></div>
            {d.vam.length ? d.vam.slice(0, 4).map((c) => (
              <Link key={c.id} to={`/claims/${c.id}`} className="fhm-rij"><i style={{ background: "#7C5AD6" }} /><span><b>{titelVan(c)}</b><small>{c.leverancier || "—"}</small></span><em>Mail plakken</em></Link>
            )) : <p className="fhm-leeg">Niets open bij VAM.</p>}
          </div>
          <div className="fhm-kaart">
            <div className="fhm-kop"><b>Geld onderweg</b><span>{euroKort(som(d.onderweg))}</span></div>
            {d.geld.length ? d.geld.slice(0, 4).map(({ c, v }) => (
              <Link key={c.id} to={`/claims/${c.id}`} className="fhm-rij"><i style={{ background: "#1E9A5A" }} /><span><b>{titelVan(c)}</b><small>{c.leverancier || "—"}{v ? ` · ± ${korteDatum(v)}` : ""}</small></span><em className="geld">{euroKort(c.bedrag)}</em></Link>
            )) : <p className="fhm-leeg">Geen claims onderweg.</p>}
          </div>
        </div>
      </div>

      <div className="fhm-laatst">
        <div className="fhm-kop"><b>Laatste claims</b><Link to="/claims">Alle {actief.length} →</Link></div>
        <ClaimKaarten claims={d.laatste} termijn={inst.dagen} />
      </div>
    </section>
  );
}
