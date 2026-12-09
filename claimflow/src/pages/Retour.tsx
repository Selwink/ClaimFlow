import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../state/Store";
import { useToast } from "../state/Toast";
import { RETOUR_EERDER, haalRetouren, bewaarRetour, verwijderRetour, type Retour as RetourItem } from "../lib/api";
import { datum } from "../lib/format";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop, Sheet } from "../components/ui";

const vandaag = () => new Date().toISOString().slice(0, 10);
const nieuwId = () => `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const norm = (s?: string) => (s || "").replace(/[\s.-]/g, "").toLowerCase();
const wanneer = (r: RetourItem) => r.verstuurd || r.klaar;
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const maandNaam = (d: string) => (d ? `${MAANDEN[Number(d.slice(5, 7)) - 1] || ""} ${d.slice(0, 4)}` : "Zonder datum");
const JAAR = new Date().getFullYear();
const JAREN = Array.from({ length: 25 }, (_, i) => String(JAAR - i));

/** Small chair drawing for each row. */
const Stoel = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="15" y="6" width="18" height="17" rx="5" fill="currentColor" opacity=".9" /><rect x="11" y="23" width="26" height="7" rx="3.5" fill="currentColor" /><path d="M24 30v8M14 42h20M17 42l7-4 7 4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" /></svg>
);

/** Chairs we send back to Wellco: type, year built and frame number. A chair counts as sent the moment it is entered. */
export function Retour() {
  const { naam, magBewerken } = useStore();
  const toon = useToast();
  const [lijst, setLijst] = useState<RetourItem[] | null>(null);
  const [fout, setFout] = useState("");
  const [zoek, setZoek] = useState("");
  const [type, setType] = useState("");
  const [bouwjaar, setBouwjaar] = useState("");
  const [frame, setFrame] = useState("");
  const [bezig, setBezig] = useState(false);
  const [weg, setWeg] = useState<RetourItem | null>(null);
  const frameVeld = useRef<HTMLInputElement>(null);

  useEffect(() => { haalRetouren().then(setLijst).catch((e: Error) => { setFout(e.message); setLijst([]); }); }, []);

  const alle = lijst || [];
  const dubbel = useMemo(() => { const f = norm(frame); return f ? alle.find((r) => norm(r.frame) === f) : undefined; }, [alle, frame]);
  const types = useMemo(() => [...new Set(alle.map((r) => r.type.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "nl")), [alle]);
  const jaarFout = bouwjaar !== "" && !/^\d{4}$/.test(bouwjaar);
  const maand = vandaag().slice(0, 7);
  const dezeMaand = alle.filter((r) => wanneer(r).slice(0, 7) === maand).length;
  const groepen = useMemo(() => {
    const z = norm(zoek);
    const rijen = alle.filter((r) => !z || norm(`${r.frame} ${r.type} ${r.bouwjaar || ""}`).includes(z)).sort((a, b) => wanneer(b).localeCompare(wanneer(a)));
    const m = new Map<string, RetourItem[]>();
    for (const r of rijen) { const k = wanneer(r).slice(0, 7); m.set(k, [...(m.get(k) || []), r]); }
    return [...m.entries()];
  }, [alle, zoek]);
  const kan = !!frame.trim() && !dubbel && !jaarFout && !bezig;

  async function verstuur() {
    const f = frame.trim();
    if (!kan) return;
    setBezig(true);
    const r: RetourItem = { id: nieuwId(), frame: f, type: type.trim(), bouwjaar, voorziening: "", reden: "", status: "verstuurd", klaar: vandaag(), verstuurd: vandaag(), wie: naam || "" };
    const oud = alle;
    setLijst([r, ...oud]);
    try { await bewaarRetour(r); toon(`Frame ${f} verstuurd naar Wellco`); setFrame(""); frameVeld.current?.focus(); }
    catch (e) { setLijst(oud); toon(`Niet opgeslagen: ${(e as Error).message}`); }
    setBezig(false);
  }

  return (
    <div className="pagina pagina-smal rt">
      <PaginaKop boven="Wellco" titel="Retour Wellco" />
      <p className="rt-uitleg">Stoelen die we niet meer gebruiken gaan direct retour naar Wellco. Vul type, bouwjaar en framenummer in; de stoel staat meteen op verstuurd.</p>

      <div className="rt-tellers rt-tellers-2">
        <div className="rt-teller"><b>{lijst ? alle.length + RETOUR_EERDER : "—"}</b><span>Totaal verstuurd</span></div>
        <div className="rt-teller"><b>{dezeMaand}</b><span>Deze maand</span></div>
      </div>

      {magBewerken && (
        <section className="kaart rt-nieuw" aria-label="Stoel retour sturen">
          <div className="rt-nieuw-kop"><span className="rt-nieuw-ic"><Stoel /></span><div><h2>Stoel retour sturen</h2><small>Naar Wellco</small></div></div>
          <div className="rt-velden">
            <label className="veld rt-v-type"><span className="veld-label">Type</span>
              <input value={type} onChange={(e) => setType(e.target.value)} placeholder="Bijv. Tango 700E" list="rt-types" autoComplete="off" />
              <datalist id="rt-types">{types.map((t) => <option key={t} value={t} />)}</datalist>
            </label>
            <label className="veld rt-v-jaar"><span className="veld-label">Bouwjaar</span>
              <input value={bouwjaar} onChange={(e) => setBouwjaar(e.target.value.replace(/\D/g, "").slice(0, 4))} placeholder={String(JAAR - 5)} inputMode="numeric" list="rt-jaren" autoComplete="off" />
              <datalist id="rt-jaren">{JAREN.map((j) => <option key={j} value={j} />)}</datalist>
              {jaarFout ? <span className="veld-hint rt-let">Vul vier cijfers in, bijv. {JAAR - 5}.</span> : null}
            </label>
            <label className="veld rt-v-frame"><span className="veld-label">Framenummer</span>
              <input ref={frameVeld} className="mono" value={frame} onChange={(e) => setFrame(e.target.value)} placeholder="Bijv. WC123456" autoComplete="off" onKeyDown={(e) => { if (e.key === "Enter") void verstuur(); }} />
              {dubbel ? <span className="veld-hint rt-let">Dit frame is al verstuurd op {datum(wanneer(dubbel))}.</span> : null}
            </label>
          </div>
          <button type="button" className="knop knop-rood rt-voeg" disabled={!kan} onClick={verstuur}>
            <Icon naam="vink" maat={18} /> {bezig ? "Opslaan…" : "Verstuurd naar Wellco"}
          </button>
        </section>
      )}

      <label className="rt-zoek"><Icon naam="zoek" maat={18} /><input className="rt-zoek-in" value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoek op frame, type of bouwjaar" aria-label="Zoeken" /></label>

      {lijst === null ? <p className="rt-uitleg">Laden…</p>
        : fout ? <Leeg titel="De lijst kon niet worden geladen" tekst={fout} />
        : groepen.length === 0 ? <Leeg titel={zoek ? "Niets gevonden" : "Nog geen stoelen"} tekst={magBewerken && !zoek ? "Vul hierboven type, bouwjaar en framenummer in." : undefined} />
        : groepen.map(([k, rijen]) => (
          <section key={k} className="rt-groep">
            <h3 className="rt-maand">{maandNaam(k)}<span>{rijen.length}</span></h3>
            <ul className="rt-lijst">
              {rijen.map((r) => (
                <li key={r.id} className="kaart rt-item">
                  <span className="rt-ic"><Stoel /></span>
                  <div className="rt-tekst">
                    <span className="rt-frame mono">{r.frame}</span>
                    {(r.type || r.bouwjaar) && (
                      <span className="rt-chips">
                        {r.type && <span className="rt-chip">{r.type}</span>}
                        {r.bouwjaar && <span className="rt-chip rt-chip-jaar">Bouwjaar {r.bouwjaar}</span>}
                      </span>
                    )}
                    <small className="rt-datum">Verstuurd {datum(wanneer(r))}{r.wie ? ` · ${r.wie}` : ""}</small>
                  </div>
                  {magBewerken && <button type="button" className="icoonknop icoonknop-rood" onClick={() => setWeg(r)} aria-label={`Frame ${r.frame} verwijderen`} title="Verwijderen"><Icon naam="prullenbak" maat={18} /></button>}
                </li>
              ))}
            </ul>
          </section>
        ))}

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
