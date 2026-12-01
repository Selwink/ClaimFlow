import { useState } from "react";
import type { Claim, LgarMelding } from "../lib/types";
import { useStore } from "../state/Store";
import { metRegel } from "../lib/claims";
import { datum } from "../lib/format";
import { leesBestand } from "../lib/lgar";
import { aantalVelden, leesMelding, meldingVan, pastBij, verschillen } from "../lib/lgarMelding";
import { Icon } from "./Icon";
import { Sheet } from "./ui";

const VELDEN: Array<[keyof LgarMelding, string]> = [
  ["order", "Ordernummer reparatie"], ["factuur", "Factuur / pakbon"], ["aankoop", "Aankoopdatum"], ["voorziening", "Voorzieningnummer"],
  ["product", "Productcategorie"], ["type", "Type"], ["frame", "Framenummer"],
];

/** The supplier's LGAR confirmation mail, shown as its own card on the claim. */
export function LgarKaart({ claim }: { claim: Claim }) {
  const { magBewerken, bewaar, naam } = useStore();
  const [open, setOpen] = useState(false);
  const [rma, setRma] = useState("");
  const huidig = meldingVan(claim);

  const sla = async (m: LgarMelding) => {
    const c = metRegel(claim, `LGAR-melding vastgelegd${m.order ? ` · order ${m.order}` : ""}`, naam, { soort: "lgar", lgar: m });
    return bewaar([c], "LGAR-melding bewaard", [claim]);
  };

  if (!huidig) {
    if (!magBewerken) return null;
    return (
      <section className="kaart lg-kaart lg-leeg">
        <h2 className="sectiekop">LGAR-melding</h2>
        <button type="button" className="lg-toevoegen" onClick={() => setOpen(true)}>
          <span className="lg-ic" aria-hidden="true">RMA</span>
          <span><b>LGAR-melding toevoegen</b><small>Zet de bevestigingsmail van de leverancier bij deze claim</small></span>
          <Icon naam="plus" maat={18} />
        </button>
        <Toevoegen open={open} sluit={() => setOpen(false)} claim={claim} sla={sla} />
      </section>
    );
  }

  const m = huidig.m;
  return (
    <section className="kaart lg-kaart">
      <div className="lg-kop">
        <span className="lg-ic" aria-hidden="true">RMA</span>
        <span><b>LGAR-melding</b><small>Bevestiging van de leverancier · {datum(huidig.n.d.slice(0, 10))}</small></span>
        <span className="lg-ok"><Icon naam="vink" maat={13} /> Ingediend</span>
      </div>
      <div className="lg-rma">
        <div className={m.rma ? "" : "leeg"}><small>RMA-nummer</small>
          {m.rma ? <b>{m.rma}</b> : magBewerken ? (
            <form onSubmit={(e) => { e.preventDefault(); if (rma.trim()) void sla({ ...m, rma: rma.trim() }); }}>
              <input value={rma} onChange={(e) => setRma(e.target.value)} placeholder="volgt nog" aria-label="RMA-nummer" />
              {rma.trim() && <button type="submit">Opslaan</button>}
            </form>
          ) : <b>volgt nog</b>}
        </div>
        <div><small>Storingscategorie</small><b>{m.categorie || "—"}</b></div>
      </div>
      <dl className="lg-feiten">{VELDEN.filter(([k]) => m[k]).map(([k, l]) => <div key={k}><dt>{l}</dt><dd>{m[k] as string}</dd></div>)}</dl>
      {m.storing && <p className="lg-storing"><small>Omschrijving storing</small>{m.storing}</p>}
      {m.artikelen && m.artikelen.length > 0 && (
        <table className="lg-art"><thead><tr><th>Art.nr.</th><th>Aant.</th><th>Omschrijving</th></tr></thead>
          <tbody>{m.artikelen.map((a, i) => <tr key={i}><td>{a.nr}</td><td className="n">{a.aantal}</td><td>{a.omschrijving}</td></tr>)}</tbody></table>
      )}
      {magBewerken && <button type="button" className="lg-opnieuw" onClick={() => setOpen(true)}>Nieuwe melding toevoegen</button>}
      <Toevoegen open={open} sluit={() => setOpen(false)} claim={claim} sla={sla} />
    </section>
  );
}

/** Sheet to add the mail: paste the text, or pick a photo or pdf; the fields are read automatically. */
function Toevoegen({ open, sluit, claim, sla }: { open: boolean; sluit: () => void; claim: Claim; sla: (m: LgarMelding) => Promise<boolean> }) {
  const [tekst, setTekst] = useState("");
  const [bezig, setBezig] = useState("");
  const m = tekst.trim() ? leesMelding(tekst) : null;
  const past = m ? pastBij(claim, m) : null;
  const kies = async (f?: File) => {
    if (!f) return;
    setBezig("Mail wordt gelezen…");
    try { const { tekst: t } = await leesBestand(f); setTekst(t); } finally { setBezig(""); }
  };
  const klaar = async () => { if (!m) return; setBezig("Opslaan…"); const ok = await sla(m); setBezig(""); if (ok) { setTekst(""); sluit(); } };
  return (
    <Sheet titel="LGAR-melding toevoegen" open={open} sluit={sluit}
      voet={<>
        <button type="button" className="knop knop-zacht" onClick={sluit}>Annuleren</button>
        <button type="button" className="knop knop-rood" disabled={!m || !aantalVelden(m) || !!bezig} onClick={klaar}>{bezig || "Opslaan bij de claim"}</button>
      </>}>
      <p className="t-zacht">Plak de tekst van de mail, of kies een foto of pdf. ClaimFlow leest de velden zelf.</p>
      <div className="lg-keus">
        <label><Icon naam="camera" maat={18} /> Foto van de mail<input type="file" accept="image/*" hidden onChange={(e) => { void kies(e.target.files?.[0]); e.target.value = ""; }} /></label>
        <label><Icon naam="document" maat={18} /> Pdf kiezen<input type="file" accept=".pdf,application/pdf" hidden onChange={(e) => { void kies(e.target.files?.[0]); e.target.value = ""; }} /></label>
      </div>
      <textarea className="lg-plak" rows={7} value={tekst} onChange={(e) => setTekst(e.target.value)} placeholder={"RMA storingscategorie   1 - Aandrijfmotor\nFactuurnr/Pakbonnr leverancier   V50025005692\n…"} aria-label="Tekst van de mail" />
      {m && (
        <div className={`lg-gelezen${past === false ? " fout" : ""}`}>
          <b>{aantalVelden(m)} {aantalVelden(m) === 1 ? "veld" : "velden"} gelezen.</b>{" "}
          {past === true ? "Frame- en voorzieningnummer kloppen met deze claim." : past === false ? <>Kijk even na, dit wijkt af van de claim: {verschillen(claim, m).join("; ")}. Pas het zo nodig aan in de tekst hierboven.</> : ""}
        </div>
      )}
    </Sheet>
  );
}
