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
import { Baan, type BaanClaim } from "./Baan";
import { openPalet } from "./Palet";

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

  // real activity from the claims' timelines: the logbook around Flow
  const log = useMemo(() => actief.flatMap((c) => (c.notities || []).map((n) => ({ c, n })))
    .sort((x, y) => (y.n.d || "").localeCompare(x.n.d || "")).slice(0, 4), [actief]);
  const baan = useMemo<BaanClaim[]>(() => d.open.slice(0, 18).map((c) => overTermijn(c, inst.dagen)
    ? { c, ring: 0, kleur: "#D3261D" } : statusVan(c) === "ingediend" ? { c, ring: 1, kleur: wachtOpVam(c) ? "#7C5AD6" : "#3FB2C6" } : { c, ring: 2, kleur: "#E8A91C" }), [d.open, inst.dagen]);
  const kleur = (t: string, naar?: string) => naar === "gehonoreerd" ? "#1E9A5A" : naar === "ingediend" ? "#3FB2C6" : naar === "afgewezen" ? "#D3261D" : /^VAM/.test(t) ? "#7C5AD6" : /^Claim/.test(t) ? "#D3261D" : "#E8A91C";

  return (
    <section className="hd fhm fx" aria-label="Home">
      <div className="fx-ruimte">
        <svg className="fx-lijnen" viewBox="0 0 1200 760" preserveAspectRatio="none" aria-hidden="true"><g fill="none" strokeWidth="1.5" strokeDasharray="4 8"><path d="M600 330C470 260 400 190 330 160" /><path d="M600 330C730 260 800 190 870 160" /><path d="M600 400C470 470 400 540 330 580" /><path d="M600 400C730 470 800 540 870 580" /></g></svg>

        <div className="fx-kern">
          <Baan claims={baan} kern={<Orb maat={150} />} />
          <div className="baan-uitleg" aria-hidden="true"><span><i style={{ background: "#D3261D" }} />over termijn</span><span><i style={{ background: "#7C5AD6" }} />wacht op VAM</span><span><i style={{ background: "#3FB2C6" }} />ingediend</span><span><i style={{ background: "#E8A91C" }} />nieuw</span></div>
          <span className="fhm-ey">{DAGEN[vandaag.getDay()]} {vandaag.toLocaleDateString("nl-NL", { day: "numeric", month: "long" })} · Flow</span>
          <h1>{groet}{voornaam ? <>, <span className="fhm-irid">{voornaam}.</span></> : "."}</h1>
          <p className="fx-zin"><b>{flow}.</b>{d.vam.length ? <> <em>{d.vam.length} {d.vam.length === 1 ? "wacht" : "wachten"} op VAM.</em></> : null}</p>
          <button type="button" className="fx-stem" onClick={openPalet}><span className="fx-mic" aria-hidden="true"><i /><i /><i /><i /></span>Zeg of typ iets tegen Flow…<kbd>Ctrl K</kbd></button>
          <div className="fhm-knoppen">
            <a href="#nu" className="fhm-btn">Wat vraagt Flow <Icon naam="pijl" maat={18} /></a>
            {magBewerken && <Link to="/nieuw" className="fhm-btn lt"><Icon naam="plus" maat={18} /> Claim</Link>}
          </div>
        </div>

        <div className="fx-paneel hud p1">
          <div className="fhm-kop"><b>Logboek</b><span className="fx-live"><i />live</span></div>
          {log.length ? log.map(({ c, n }, i) => (
            <Link key={i} to={`/claims/${c.id}`} className="fx-log"><span className="t">{n.d ? korteDatum(n.d.slice(0, 10)) : ""}</span><i style={{ background: kleur(n.t, n.naar) }} /><span className="x"><b>{n.t.replace(/^VAM:\s*/, "VAM: ").slice(0, 60)}</b><small>{titelVan(c)}{n.w ? ` · ${n.w}` : ""}</small></span></Link>
          )) : <p className="fhm-leeg">Nog geen activiteit.</p>}
        </div>

        <div className="fx-paneel hud p2">
          <div className="fhm-kop"><b>Digitale tweeling</b><span>{eerst ? "over termijn" : "alles goed"}</span></div>
          <div className="fx-tw">
            <VelaTwin className="fx-stoel" />
            <div>
              {eerst ? <Link to={`/claims/${eerst.id}`} className="fx-tw-t"><b>{titelVan(eerst)}</b><small>{eerst.leverancier || "—"} · {eerst.onderdeel || "onderdeel"}</small></Link> : <span className="fx-tw-t"><b>Alles binnen termijn</b><small>{meervoud(d.open.length, "open claim", "open claims")}</small></span>}
              <ul className="fx-lijst">
                <li><i style={{ background: "#D3261D" }} />{d.laat.length} over termijn</li>
                <li><i style={{ background: "#7C5AD6" }} />{d.vam.length} wacht op VAM</li>
                <li><i style={{ background: "#1E9A5A" }} />{d.open.length - d.laat.length} op schema</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="fx-paneel hud p3">
          <div className="fhm-kop"><b>Wacht op VAM</b><Link to="/claims?tab=vam">Alle →</Link></div>
          {d.vam.length ? d.vam.slice(0, 3).map((c) => (
            <Link key={c.id} to={`/claims/${c.id}`} className="fhm-rij"><i style={{ background: "#7C5AD6" }} /><span><b>{titelVan(c)}</b><small>{c.leverancier || "—"}</small></span><em>Bekijk</em></Link>
          )) : <p className="fhm-leeg">Niets open bij VAM.</p>}
        </div>

        <div className="fx-paneel hud p4">
          <div className="fhm-kop"><b>Geld onderweg</b><span>{meervoud(d.onderweg.length, "claim", "claims")}</span></div>
          <b className="fx-groot">{euroKort(som(d.onderweg))}</b>
          <small className="fx-sub">{euroKort(gm.bedrag)} geclaimd deze maand · {d.graad ?? "—"}{d.graad != null ? "%" : ""} gehonoreerd</small>
          <div className="fx-staaf">{d.geld.slice(0, 8).map(({ c, v }, i) => <i key={c.id} title={`${titelVan(c)}${v ? ` · ± ${korteDatum(v)}` : ""}`} style={{ height: `${30 + ((Number(c.bedrag) || 0) / Math.max(1, ...d.geld.map((g) => Number(g.c.bedrag) || 0))) * 70}%`, ["--i" as string]: i }} />)}</div>
        </div>
      </div>

      <div className="fhm-grid">
        <div id="nu" className="fhm-nu"><NuDoen /></div>
        <div className="fhm-laatst">
          <div className="fhm-kop"><b>Laatste claims</b><Link to="/claims">Alle {actief.length} →</Link></div>
          <ClaimKaarten claims={d.laatste.slice(0, 3)} termijn={inst.dagen} />
        </div>
      </div>
    </section>
  );
}
