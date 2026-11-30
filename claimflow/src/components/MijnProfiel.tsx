import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../state/Store";
import { som, statusVan, titelVan } from "../lib/claims";
import { datum, euroKort, dezeMaand } from "../lib/format";
import { bewaarProfiel, leesProfiel, type Profiel } from "../lib/profiel";
import { Icon } from "./Icon";

const KLEUREN = ["#0D6F82", "#9E1B1F", "#1A1A20", "#C9A45C", "#1E9A5A", "#7C5AD6"];
const FUNCTIES = ["Werkvoorbereider", "Monteur", "Planner", "Teamleider", "Administratie", "Anders"];
const STARTS: Array<[string, string]> = [["/", "Home"], ["/claims", "Claims"], ["/bord", "Flow-bord"], ["/nieuw", "Nieuwe claim"], ["/rapportage", "Rapportage"]];

/** Turns a chosen photo into a small square picture so it fits in the browser storage. */
function verklein(f: File): Promise<string> {
  return new Promise((ok, mis) => {
    const img = new Image(); const url = URL.createObjectURL(f);
    img.onload = () => {
      const z = 240, c = document.createElement("canvas"); c.width = z; c.height = z;
      const s = Math.min(img.width, img.height), x = (img.width - s) / 2, y = (img.height - s) / 2;
      c.getContext("2d")!.drawImage(img, x, y, s, s, 0, 0, z, z); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", .82));
    };
    img.onerror = mis; img.src = url;
  });
}

/** The person's own profile: photo or colour, role, own numbers, own recent activity and personal preferences. */
export function MijnProfiel() {
  const { actief, naam, rol, inst } = useStore();
  const [p, setP] = useState<Profiel>(() => leesProfiel(naam));
  const [kiesKleur, setKiesKleur] = useState(false);
  const foto = useRef<HTMLInputElement>(null);
  useEffect(() => { setP(leesProfiel(naam)); }, [naam]);
  const zet = (n: Partial<Profiel>) => { const v = { ...p, ...n }; setP(v); bewaarProfiel(naam, v); };

  const ik = (naam || "").trim().toLowerCase();
  const d = useMemo(() => {
    const mijn = actief.filter((c) => (c.notities || []).some((n) => (n.w || "").trim().toLowerCase() === ik && /^Claim (aangemaakt|vastgelegd)/.test(n.t)));
    const maand = dezeMaand();
    const dezeM = mijn.filter((c) => (c.notities || []).some((n) => (n.w || "").trim().toLowerCase() === ik && /^Claim/.test(n.t) && (n.d || "").startsWith(maand)));
    const terug = som(mijn.filter((c) => statusVan(c) === "gehonoreerd"));
    const act = actief.flatMap((c) => (c.notities || []).filter((n) => (n.w || "").trim().toLowerCase() === ik).map((n) => ({ c, n })))
      .sort((a, b) => (b.n.d || "").localeCompare(a.n.d || "")).slice(0, 6);
    return { mijn, dezeM, terug, act };
  }, [actief, ik]);

  return (
    <section className="mp">
      <div className="mp-kop">
        <button type="button" className="mp-av" style={{ background: p.foto ? `center/cover url(${p.foto})` : p.kleur }} onClick={() => foto.current?.click()} aria-label="Profielfoto kiezen">
          {!p.foto && (naam || "?").slice(0, 1).toUpperCase()}
          <span className="mp-cam"><Icon naam="camera" maat={14} /></span>
        </button>
        <input ref={foto} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) zet({ foto: await verklein(f) }); }} />
        <div className="mp-wie">
          <b>{naam || "Je account"}</b>
          <select value={p.functie} onChange={(e) => zet({ functie: e.target.value })} aria-label="Functie">{FUNCTIES.map((f) => <option key={f}>{f}</option>)}</select>
          <small>{rol === "beheer" ? "Beheerder" : "Alleen kijken"} · {inst.vestiging}</small>
        </div>
        <div className="mp-knoppen">
          <button type="button" onClick={() => setKiesKleur((k) => !k)}>Kleur</button>
          {p.foto && <button type="button" onClick={() => zet({ foto: undefined })}>Foto weg</button>}
        </div>
      </div>
      {kiesKleur && <div className="mp-kleuren">{KLEUREN.map((k) => <button key={k} type="button" aria-label={`Kleur ${k}`} aria-pressed={p.kleur === k} style={{ background: k }} onClick={() => zet({ kleur: k, foto: undefined })} />)}</div>}

      <div className="mp-cijfers">
        <Link to="/claims?door=mij"><small>Door jou</small><b>{d.mijn.length}</b><span>claims aangemaakt</span></Link>
        <Link to="/claims?door=mij"><small>Deze maand</small><b>{d.dezeM.length}</b><span>nieuw van jou</span></Link>
        <Link to="/rapportage"><small>Teruggehaald</small><b>{euroKort(d.terug)}</b><span>op jouw claims</span></Link>
      </div>

      <div className="mp-blok">
        <h3>Mijn voorkeuren</h3>
        <label className="mp-rij"><span><b>Startpagina</b><small>Waar de app opent</small></span>
          <select value={p.start} onChange={(e) => zet({ start: e.target.value })}>{STARTS.map(([w, l]) => <option key={w} value={w}>{l}</option>)}</select></label>
        <label className="mp-rij"><span><b>Rustige weergave</b><small>Geen bewegingen en animaties</small></span>
          <input type="checkbox" role="switch" className="schakelaar" checked={p.rustig} onChange={(e) => zet({ rustig: e.target.checked })} /></label>
        <label className="mp-rij"><span><b>Flow-maatje</b><small>Het robotje rechtsonder met tips en hulp</small></span>
          <input type="checkbox" role="switch" className="schakelaar" checked={!p.maatjeUit} onChange={(e) => zet({ maatjeUit: !e.target.checked })} /></label>
      </div>

      <div className="mp-blok">
        <h3>Mijn laatste acties</h3>
        {d.act.length === 0 ? <p className="mp-leeg">Nog niets gedaan onder jouw naam.</p> : d.act.map(({ c, n }, i) => (
          <Link key={i} to={`/claims/${c.id}`} className="mp-act"><i /><span><b>{n.t.length > 60 ? `${n.t.slice(0, 58)}…` : n.t}</b><small>{titelVan(c)} · {n.d ? datum(n.d.slice(0, 10)) : ""}</small></span></Link>
        ))}
      </div>
    </section>
  );
}
