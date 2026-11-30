import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useStore } from "../state/Store";
import { titelVan } from "../lib/claims";
import { Icon } from "./Icon";

interface Check { ids: string[]; mist: Array<{ id: string; mist: string[] }> }

/** Before submitting: shows what is still missing, with Aanvullen, Toch indienen or Annuleren. */
export function IndienCheck() {
  const { claims, zetStatus } = useStore();
  const nav = useNavigate();
  const [c, setC] = useState<Check | null>(null);
  const [bezig, setBezig] = useState(false);
  useEffect(() => {
    const h = (e: Event) => setC((e as CustomEvent<Check>).detail);
    window.addEventListener("claimflow-indiencheck", h);
    return () => window.removeEventListener("claimflow-indiencheck", h);
  }, []);
  useEffect(() => {
    if (!c) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setC(null); };
    addEventListener("keydown", esc); return () => removeEventListener("keydown", esc);
  }, [c]);
  if (!c) return null;
  const naam = (id: string) => { const x = claims.find((k) => k.id === id); return x ? titelVan(x) : "Claim"; };
  const eerste = c.mist[0];
  return (
    <div className="ick-laag" onMouseDown={(e) => { if (e.target === e.currentTarget) setC(null); }}>
      <div className="ick" role="dialog" aria-modal="true" aria-labelledby="ic-titel">
        <span className="ic-ic" aria-hidden="true"><Icon naam="waarschuwing" maat={22} /></span>
        <h2 id="ic-titel">Nog niet compleet</h2>
        <p>{c.mist.length === 1 ? "Vul dit eerst aan, dan kan de leverancier de claim goed beoordelen." : `${c.mist.length} claims missen nog gegevens.`}</p>
        <ul className="ic-lijst">
          {c.mist.slice(0, 5).map((m) => (
            <li key={m.id}><b>{naam(m.id)}</b><span>{m.mist.map((x) => <em key={x}>{x}</em>)}</span></li>
          ))}
        </ul>
        <div className="ic-knoppen">
          <button type="button" className="ic-hoofd" onClick={() => { setC(null); nav(`/claims/${eerste.id}/bewerken`); }}><Icon naam="potlood" maat={18} /> Nu aanvullen</button>
          <button type="button" className="ic-zacht" disabled={bezig} onClick={async () => { setBezig(true); await zetStatus(c.ids, "ingediend", true); setBezig(false); setC(null); }}>Toch indienen</button>
          <button type="button" className="ic-link" onClick={() => setC(null)}>Annuleren</button>
        </div>
      </div>
    </div>
  );
}
