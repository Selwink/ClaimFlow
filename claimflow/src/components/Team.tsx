import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../state/Store";
import { dezeMaand, euroKort, ls, periodLabel } from "../lib/format";
import { dezeWeek, teruggehaaldPerMaand, totaalTerug, uitbesteedTotaal, geclaimdDezeMaand } from "../lib/team";
import { Icon } from "./Icon";
import { Optel } from "./Optel";
import { Confetti } from "./Confetti";

/** Shows the goal celebration straight away (preview from Profiel). */
export const toonDoelFeest = () => window.dispatchEvent(new Event("claimflow-feest"));

/** Start page: the total the claims have brought in so far. */
export function TotaalKaart() {
  const { actief } = useStore();
  const t = useMemo(() => totaalTerug(actief), [actief]);
  return (
    <section className="totaalkaart" aria-labelledby="totaal-kop">
      <span className="totaal-ic" aria-hidden="true"><Icon naam="vink" maat={22} /></span>
      <div>
        <small className="bovenschrift" id="totaal-kop">Totaal teruggehaald</small>
        <b className="totaal-bedrag"><Optel waarde={t.bedrag} opmaak={euroKort} ms={1300} /></b>
        <span className="totaal-sub">{t.gehonoreerd} gehonoreerd · geld is binnen{t.ingediend ? ` · ${t.ingediend} ingediend` : ""}</span>
      </div>
    </section>
  );
}

/** Start page: everything ever handed to a supplier. */
export function UitbesteedKaart() {
  const { actief } = useStore();
  const u = useMemo(() => uitbesteedTotaal(actief), [actief]);
  return (
    <section className="uitbesteedkaart" aria-labelledby="uitbesteed-kop">
      <span className="uitbesteed-ic" aria-hidden="true"><Icon naam="fabriek" maat={22} /></span>
      <div>
        <small className="bovenschrift" id="uitbesteed-kop">Uitbesteed</small>
        <b className="uitbesteed-bedrag"><Optel waarde={u.bedrag} opmaak={euroKort} ms={1300} /></b>
        <span className="uitbesteed-sub">{u.aantal === 1 ? "1 claim" : `${u.aantal} claims`} aan leveranciers gegeven</span>
      </div>
    </section>
  );
}

/** Vandaag card: the team's progress toward this month's goal, and what everyone did together this week. */
export function TeamKaart() {
  const { actief, inst, naam } = useStore();
  const week = useMemo(() => dezeWeek(actief, naam), [actief, naam]);
  // the goal is measured on what is claimed this month: it grows as claims are filed
  const geclaimd = useMemo(() => geclaimdDezeMaand(actief), [actief]);
  const doel = inst.maanddoel;
  const deel = doel ? Math.min(1, geclaimd.bedrag / doel) : 0;
  const gehaald = geclaimd.bedrag >= doel;
  const maandNaam = periodLabel(dezeMaand()).split(" ")[0].toLowerCase();
  const mijn = [week.ik.toegevoegd && `${week.ik.toegevoegd} toegevoegd`, week.ik.ingediend && `${week.ik.ingediend} ingediend`, week.ik.gehonoreerd && `${week.ik.gehonoreerd} gehonoreerd`].filter(Boolean);

  return (
    <section className={`teamkaart${gehaald ? " teamkaart-gehaald" : ""}`} aria-labelledby="team-kop">
      <div className="teamkaart-kop">
        <span className="team-ic" aria-hidden="true"><Icon naam={gehaald ? "vink" : "persoon"} maat={22} /></span>
        <div>
          <small className="bovenschrift" id="team-kop">Samen in {maandNaam}</small>
          <b className="team-bedrag"><Optel waarde={geclaimd.bedrag} opmaak={euroKort} ms={1100} /> <span>van {euroKort(doel)}</span></b>
        </div>
      </div>
      <div className="balk balk-licht team-balk" role="progressbar" aria-label="Maanddoel" aria-valuenow={Math.round(deel * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.round(deel * 100)}%` }} /></div>
      <p className="team-regel team-uit">{geclaimd.aantal} {geclaimd.aantal === 1 ? "claim" : "claims"} deze maand{geclaimd.uitAantal ? <>, waarvan <b>{euroKort(geclaimd.uitbesteed)}</b> uitbesteed ({geclaimd.uitAantal})</> : ", nog niets uitbesteed"}.</p>
      <p className="team-regel">{gehaald ? <><b>Maanddoel gehaald!</b> Mooi werk, team.</> : <>Nog <b>{euroKort(Math.max(0, doel - geclaimd.bedrag))}</b> tot het maanddoel.</>}</p>
      <div className="team-week" aria-label="Deze week samen">
        <div><b><Optel waarde={week.team.toegevoegd} /></b><span>toegevoegd</span></div>
        <div><b><Optel waarde={week.team.ingediend} /></b><span>ingediend</span></div>
        <div><b className="t-turk"><Optel waarde={week.team.gehonoreerd} /></b><span>gehonoreerd</span></div>
      </div>
      <p className="team-ik"><Icon naam="persoon" maat={14} /> {mijn.length ? <>Jouw week: {mijn.join(", ")}. Dank je!</> : <>Deze week nog niets van jou. Elke claim telt mee voor het bedrijf.</>}</p>
    </section>
  );
}

/** Celebration for everyone, once per month, when the team reaches the monthly goal. */
export function DoelGehaald() {
  const { actief, inst, geladen, rol } = useStore();
  const maand = useMemo(() => geclaimdDezeMaand(actief), [actief]);
  const [feest, setFeest] = useState(false);
  useEffect(() => { const h = () => setFeest(true); window.addEventListener("claimflow-feest", h); return () => window.removeEventListener("claimflow-feest", h); }, []);
  useEffect(() => {
    if (!geladen || !rol || maand.bedrag < inst.maanddoel) return;
    const k = `claimflow-doel-${dezeMaand()}`;
    if (ls.get(k)) return;
    ls.set(k, "1");
    // wait for the opening screen and the welcome tour (which appears shortly after it) to be gone
    let rustig = 0;
    const t = setInterval(() => {
      if (document.querySelector(".splash, .welkom")) { rustig = 0; return; }
      rustig += 300;
      if (rustig < 1200) return;
      clearInterval(t); setFeest(true);
    }, 300);
    return () => clearInterval(t);
  }, [geladen, rol, maand.bedrag, inst.maanddoel]);
  if (!feest) return null;
  return (
    <div className="feest" role="dialog" aria-modal="true" aria-labelledby="doel-titel" onClick={() => setFeest(false)}>
      <Confetti />
      <div className="feest-kaart feest-aurora" onClick={(e) => e.stopPropagation()}>
        <span className="feest-ring" aria-hidden="true">
          <svg viewBox="0 0 120 120"><defs><linearGradient id="feest-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8FE3F0" /><stop offset=".5" stopColor="#D9C3FF" /><stop offset="1" stopColor="#FF7A6E" /></linearGradient></defs>
            <circle cx="60" cy="60" r="50" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="9" />
            <circle className="feest-boog" cx="60" cy="60" r="50" fill="none" stroke="url(#feest-g)" strokeWidth="9" strokeLinecap="round" transform="rotate(-90 60 60)" />
          </svg>
          <b>{inst.maanddoel ? Math.min(100, Math.round((maand.bedrag / inst.maanddoel) * 100)) : 100}%</b>
        </span>
        <small className="feest-boven">Maanddoel gehaald</small>
        <h2 id="doel-titel"><Optel waarde={maand.bedrag} opmaak={euroKort} ms={1400} /></h2>
        <p>Het doel van {euroKort(inst.maanddoel)} voor {periodLabel(dezeMaand()).toLowerCase()} is binnen. Mooi werk, team!</p>
        <button type="button" className="knop knop-rood knop-vol" onClick={() => setFeest(false)} autoFocus>Top!</button>
      </div>
    </div>
  );
}

/** Rapportage: what the team got back each month against the goal. */
export function TeamPerMaand() {
  const { actief, inst } = useStore();
  const maanden = useMemo(() => [...teruggehaaldPerMaand(actief).entries()].sort(([a], [b]) => b.localeCompare(a)).slice(0, 6), [actief]);
  if (!maanden.length) return <p className="t-zacht">Nog niets teruggehaald.</p>;
  const max = Math.max(inst.maanddoel, ...maanden.map(([, v]) => v.bedrag));
  return (
    <>
      <ul className="team-maanden">
        {maanden.map(([m, v]) => {
          const gehaald = v.bedrag >= inst.maanddoel;
          return (
            <li key={m}>
              <span className="tm-maand">{periodLabel(m)}</span>
              <span className="tm-balk" aria-hidden="true"><i style={{ width: `${(v.bedrag / max) * 100}%` }} className={gehaald ? "gehaald" : ""} /><em style={{ left: `${(inst.maanddoel / max) * 100}%` }} /></span>
              <span className="tm-bedrag mono">{euroKort(v.bedrag)}</span>
              <span className={`tm-doel${gehaald ? " gehaald" : ""}`} aria-label={gehaald ? "doel gehaald" : "doel niet gehaald"}>{gehaald ? "✓" : "–"}</span>
            </li>
          );
        })}
      </ul>
      <p className="t-zacht tm-uitleg">Het streepje is het maanddoel van {euroKort(inst.maanddoel)}. <Link to="/beheer">Aanpassen in Beheer</Link></p>
    </>
  );
}
