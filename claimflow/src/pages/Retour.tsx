import { useEffect, useMemo, useState } from "react";
import { useStore } from "../state/Store";
import { useToast } from "../state/Toast";
import { haalRetouren, bewaarRetour, verwijderRetour, type Retour as RetourItem } from "../lib/api";
import { datum } from "../lib/format";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop, Sheet } from "../components/ui";

type Tab = "klaar" | "verstuurd" | "alle";
const vandaag = () => new Date().toISOString().slice(0, 10);
const nieuwId = () => `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const norm = (s?: string) => (s || "").replace(/[\s.-]/g, "").toLowerCase();
const LEEG = { frame: "", type: "", voorziening: "", reden: "" };

/** Chairs we send back to Wellco because we no longer use them, tracked by frame number and shared with the team. */
export function Retour() {
  const { claims, naam, magBewerken } = useStore();
  const toon = useToast();
  const [lijst, setLijst] = useState<RetourItem[] | null>(null);
  const [fout, setFout] = useState("");
  const [tab, setTab] = useState<Tab>("klaar");
  const [zoek, setZoek] = useState("");
  const [nieuw, setNieuw] = useState(LEEG);
  const [bezig, setBezig] = useState(false);
  const [weg, setWeg] = useState<RetourItem | null>(null);

  useEffect(() => { haalRetouren().then(setLijst).catch((e: Error) => { setFout(e.message); setLijst([]); }); }, []);

  // the app fills in the type itself when a claim with this frame number exists
  const uitClaim = useMemo(() => {
    const f = norm(nieuw.frame);
    if (f.length < 3) return undefined;
    return claims.find((c) => norm(c.frame) === f);
  }, [claims, nieuw.frame]);
  const dubbel = useMemo(() => { const f = norm(nieuw.frame); return f ? (lijst || []).find((r) => norm(r.frame) === f) : undefined; }, [lijst, nieuw.frame]);

  const alle = lijst || [];
  const tel = { klaar: alle.filter((r) => r.status === "klaar").length, verstuurd: alle.filter((r) => r.status === "verstuurd").length };
  const zichtbaar = alle
    .filter((r) => tab === "alle" || r.status === tab)
    .filter((r) => { const z = zoek.trim().toLowerCase(); return !z || [r.frame, r.type, r.voorziening, r.reden].some((v) => (v || "").toLowerCase().includes(z)); })
    .sort((a, b) => (b.verstuurd || b.klaar).localeCompare(a.verstuurd || a.klaar));

  async function bewaar(r: RetourItem, melding: string) {
    const oud = lijst || [];
    setLijst(oud.some((x) => x.id === r.id) ? oud.map((x) => (x.id === r.id ? r : x)) : [r, ...oud]);
    try { await bewaarRetour(r); toon(melding); }
    catch (e) { setLijst(oud); toon(`Niet opgeslagen: ${(e as Error).message}`); }
  }

  async function voegToe() {
    if (!nieuw.frame.trim()) return;
    setBezig(true);
    await bewaar({ id: nieuwId(), frame: nieuw.frame.trim(), type: nieuw.type.trim() || uitClaim?.type || uitClaim?.onderdeel || "", voorziening: nieuw.voorziening.trim() || uitClaim?.voorziening || "",
      reden: nieuw.reden.trim(), status: "klaar", klaar: vandaag(), verstuurd: "", wie: naam || "" }, `Frame ${nieuw.frame.trim()} staat klaar voor Wellco`);
    setNieuw(LEEG); setTab("klaar"); setBezig(false);
  }

  async function allesVerstuurd() {
    const klaar = alle.filter((r) => r.status === "klaar"), oud = alle, d = vandaag();
    setLijst(oud.map((r) => (r.status === "klaar" ? { ...r, status: "verstuurd", verstuurd: d } : r)));
    try { for (const r of klaar) await bewaarRetour({ ...r, status: "verstuurd", verstuurd: d }); toon(`${klaar.length} stoelen op verstuurd gezet`); }
    catch (e) { setLijst(oud); toon(`Niet opgeslagen: ${(e as Error).message}`); }
  }

  return (
    <div className="pagina pagina-smal rt">
      <PaginaKop boven="Wellco" titel="Retour Wellco" />
      <p className="rt-uitleg">Stoelen die we niet meer gebruiken sturen we terug naar Wellco. Zet ze hier op framenummer, dan weet iedereen wat klaarstaat en wat al weg is.</p>

      <div className="rt-tellers">
        <button type="button" className={`rt-teller${tab === "klaar" ? " aan" : ""}`} onClick={() => setTab("klaar")}><b>{tel.klaar}</b><span>Klaar om te sturen</span></button>
        <button type="button" className={`rt-teller${tab === "verstuurd" ? " aan" : ""}`} onClick={() => setTab("verstuurd")}><b>{tel.verstuurd}</b><span>Verstuurd</span></button>
        <button type="button" className={`rt-teller${tab === "alle" ? " aan" : ""}`} onClick={() => setTab("alle")}><b>{alle.length}</b><span>Totaal</span></button>
      </div>

      {magBewerken && (
        <section className="kaart rt-nieuw" aria-label="Stoel toevoegen">
          <h2>Stoel klaarzetten voor retour</h2>
          <div className="velden">
            <label className="veld"><span className="veld-label">Framenummer *</span>
              <input className="mono" value={nieuw.frame} onChange={(e) => setNieuw({ ...nieuw, frame: e.target.value })} placeholder="Bijv. WC123456" autoComplete="off" onKeyDown={(e) => { if (e.key === "Enter") void voegToe(); }} />
              {dubbel ? <span className="veld-hint rt-let">Dit frame staat al in de lijst ({dubbel.status === "verstuurd" ? `verstuurd ${datum(dubbel.verstuurd)}` : "klaar om te sturen"}).</span>
                : uitClaim ? <span className="veld-hint rt-ok">Gevonden in de claims: {uitClaim.type || uitClaim.onderdeel}{uitClaim.voorziening ? ` · voorziening ${uitClaim.voorziening}` : ""}</span> : null}
            </label>
            <label className="veld"><span className="veld-label">Type stoel</span>
              <input value={nieuw.type} onChange={(e) => setNieuw({ ...nieuw, type: e.target.value })} placeholder={uitClaim?.type || "Bijv. Vela Tango 700E"} />
            </label>
            <label className="veld"><span className="veld-label">Voorzieningnummer</span>
              <input className="mono" value={nieuw.voorziening} onChange={(e) => setNieuw({ ...nieuw, voorziening: e.target.value })} placeholder={uitClaim?.voorziening || "Optioneel"} />
            </label>
            <label className="veld"><span className="veld-label">Reden / opmerking</span>
              <input value={nieuw.reden} onChange={(e) => setNieuw({ ...nieuw, reden: e.target.value })} placeholder="Bijv. niet meer in gebruik" />
            </label>
          </div>
          <button type="button" className="knop knop-rood rt-voeg" disabled={!nieuw.frame.trim() || bezig} onClick={voegToe}><Icon naam="plus" maat={18} /> Klaarzetten</button>
        </section>
      )}

      <div className="rt-balk">
        <label className="rt-zoek"><Icon naam="zoek" maat={18} /><input className="rt-zoek-in" value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoek op frame, type of voorziening" aria-label="Zoeken" /></label>
        {magBewerken && tab === "klaar" && tel.klaar > 1 && <button type="button" className="knop knop-zacht" onClick={allesVerstuurd}><Icon naam="vink" maat={18} /> Alles verstuurd</button>}
      </div>

      {lijst === null ? <p className="rt-uitleg">Laden…</p>
        : fout ? <Leeg titel="De lijst kon niet worden geladen" tekst={fout} />
        : zichtbaar.length === 0 ? <Leeg titel={zoek ? "Niets gevonden" : tab === "verstuurd" ? "Nog niets verstuurd" : "Niets klaar om te sturen"} tekst={magBewerken && !zoek ? "Zet hierboven een stoel klaar met zijn framenummer." : undefined} />
        : (
          <ul className="rt-lijst">
            {zichtbaar.map((r) => (
              <li key={r.id} className={`kaart rt-item rt-${r.status}`}>
                <div className="rt-tekst">
                  <span className="rt-frame mono">{r.frame}</span>
                  <b>{r.type || "Stoel"}</b>
                  <small>{[r.voorziening && `voorziening ${r.voorziening}`, r.reden].filter(Boolean).join(" · ")}</small>
                  <small className="rt-datum">{r.status === "verstuurd" ? `Verstuurd ${datum(r.verstuurd)}` : `Klaargezet ${datum(r.klaar)}`}{r.wie ? ` · ${r.wie}` : ""}</small>
                </div>
                <span className={`rt-pil rt-pil-${r.status}`}>{r.status === "verstuurd" ? "Verstuurd" : "Klaar"}</span>
                {magBewerken && (
                  <div className="rt-knoppen">
                    {r.status === "klaar"
                      ? <button type="button" className="knop knop-turk" onClick={() => bewaar({ ...r, status: "verstuurd", verstuurd: vandaag() }, `Frame ${r.frame} verstuurd`)}><Icon naam="vink" maat={16} /> Verstuurd</button>
                      : <button type="button" className="knop knop-zacht" onClick={() => bewaar({ ...r, status: "klaar", verstuurd: "" }, `Frame ${r.frame} weer op klaar`)}><Icon naam="ongedaan" maat={16} /> Terug</button>}
                    <button type="button" className="icoonknop icoonknop-rood" onClick={() => setWeg(r)} aria-label={`Frame ${r.frame} verwijderen`} title="Verwijderen"><Icon naam="prullenbak" maat={18} /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

      <Sheet titel="Uit de lijst halen?" open={!!weg} sluit={() => setWeg(null)}
        voet={<><button type="button" className="knop knop-zacht" onClick={() => setWeg(null)}>Annuleren</button>
          <button type="button" className="knop knop-rood" onClick={async () => {
            const r = weg; setWeg(null); if (!r) return; const oud = alle;
            setLijst(oud.filter((x) => x.id !== r.id));
            try { await verwijderRetour(r.id); toon(`Frame ${r.frame} verwijderd`); } catch (e) { setLijst(oud); toon(`Niet verwijderd: ${(e as Error).message}`); }
          }}>Verwijderen</button></>}>
        <p>Frame {weg?.frame} verdwijnt uit de retourlijst.</p>
      </Sheet>
    </div>
  );
}
