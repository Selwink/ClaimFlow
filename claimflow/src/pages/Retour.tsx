import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../state/Store";
import { useToast } from "../state/Toast";
import { REMOTE, RETOUR_EERDER, haalRetouren, bewaarRetour, verwijderRetour, bewaarFoto, haalFotos, verwijderFoto, type Foto, type Retour as RetourItem } from "../lib/api";
import { verkleinFoto } from "../lib/foto";
import { datum } from "../lib/format";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop, Sheet } from "../components/ui";

const vandaag = () => new Date().toISOString().slice(0, 10);
const nieuwId = () => `r-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const norm = (s?: string) => (s || "").replace(/[\s.-]/g, "").toLowerCase();
const fotoSleutel = (id: string) => `retour-${id}`;
const MAAT = 1000, KWALITEIT = 0.7;
/** Saves one photo, with one retry; throws with the server's own message so the user can tell us what went wrong. */
async function slaFotoOp(id: string, data: string, wie: string): Promise<Foto> {
  try { return await bewaarFoto(fotoSleutel(id), data, wie, vandaag()); }
  catch { await new Promise((k) => setTimeout(k, 800)); return bewaarFoto(fotoSleutel(id), data, wie, vandaag()); }
}
const reden = (e: unknown) => (e instanceof Error && e.message ? e.message : "onbekende fout");
const wanneer = (r: RetourItem) => r.verstuurd || r.klaar;
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const maandNaam = (d: string) => (d ? `${MAANDEN[Number(d.slice(5, 7)) - 1] || ""} ${d.slice(0, 4)}` : "Zonder datum");

/** Photo of a chair in the list: large when there is one, a small camera button when there is none. Loads once it scrolls into view. */
function Duim({ r, open, kies }: { r: RetourItem; open: (r: RetourItem) => void; kies?: (r: RetourItem) => void }) {
  const [src, setSrc] = useState<string | null>(null);
  const [mis, setMis] = useState(false);
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!r.fotos || !REMOTE || !el.current) return;
    let af = false;
    const laad = (poging: number) => haalFotos(fotoSleutel(r.id))
      .then((f) => { if (af) return; if (f[0]?.data) { setSrc(f[0].data); setMis(false); } else if (poging < 2) setTimeout(() => laad(poging + 1), 1500); else setMis(true); })
      .catch(() => { if (!af) { if (poging < 2) setTimeout(() => laad(poging + 1), 1500); else setMis(true); } });
    const io = new IntersectionObserver((e) => { if (!e[0]?.isIntersecting) return; io.disconnect(); laad(0); }, { rootMargin: "300px" });
    io.observe(el.current);
    return () => { af = true; io.disconnect(); };
  }, [r.id, r.fotos]);
  if (!r.fotos) return (
    <button ref={el} type="button" className="rt-duim" onClick={() => (kies ? kies(r) : open(r))} aria-label={`Foto toevoegen bij frame ${r.frame}`}><Icon naam="camera" maat={20} /></button>
  );
  return (
    <button ref={el} type="button" className="rt-beeld" onClick={() => open(r)} aria-label={`Foto’s van frame ${r.frame}`}>
      {src ? <img src={src} alt={`Frame ${r.frame}`} /> : <span className="rt-beeld-laad"><Icon naam="camera" maat={26} />{mis ? "Tik om de foto te openen" : "Foto laden…"}</span>}
      {(r.fotos || 0) > 1 && <span className="rt-duim-n"><Icon naam="camera" maat={13} /> {r.fotos}</span>}
    </button>
  );
}

/** Chairs we send back to Wellco, by frame number. A chair goes out the moment it is entered, optionally with photos. */
export function Retour() {
  const { naam, magBewerken } = useStore();
  const toon = useToast();
  const [lijst, setLijst] = useState<RetourItem[] | null>(null);
  const [fout, setFout] = useState("");
  const [zoek, setZoek] = useState("");
  const [frame, setFrame] = useState("");
  const [nieuweFotos, setNieuweFotos] = useState<string[]>([]);
  const [bezig, setBezig] = useState(false);
  const [weg, setWeg] = useState<RetourItem | null>(null);
  const [bekijk, setBekijk] = useState<RetourItem | null>(null);
  const [fotos, setFotos] = useState<Foto[] | null>(null);
  const [groot, setGroot] = useState<Foto | null>(null);
  const kiesNieuw = useRef<HTMLInputElement>(null);
  const kiesErbij = useRef<HTMLInputElement>(null);
  const doel = useRef<RetourItem | null>(null);

  useEffect(() => { haalRetouren().then(setLijst).catch((e: Error) => { setFout(e.message); setLijst([]); }); }, []);

  const alle = lijst || [];
  const dubbel = useMemo(() => { const f = norm(frame); return f ? alle.find((r) => norm(r.frame) === f) : undefined; }, [alle, frame]);
  const maand = vandaag().slice(0, 7);
  const dezeMaand = alle.filter((r) => wanneer(r).slice(0, 7) === maand).length;
  const groepen = useMemo(() => {
    const z = norm(zoek);
    const rijen = alle.filter((r) => !z || norm(r.frame).includes(z)).sort((a, b) => wanneer(b).localeCompare(wanneer(a)));
    const m = new Map<string, RetourItem[]>();
    for (const r of rijen) { const k = wanneer(r).slice(0, 7); m.set(k, [...(m.get(k) || []), r]); }
    return [...m.entries()];
  }, [alle, zoek]);

  const kiesBestanden = (l: FileList | null) => [...(l || [])].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|heic|heif|webp)$/i.test(f.name)).slice(0, 6);

  async function fotosKiezen(l: FileList | null) {
    const b = kiesBestanden(l);
    if (!b.length) return;
    try { const d = await Promise.all(b.map((f) => verkleinFoto(f, MAAT, KWALITEIT))); setNieuweFotos((o) => [...o, ...d].slice(0, 6)); }
    catch (e) { toon(`Foto kon niet worden gelezen: ${reden(e)}`); }
  }

  async function verstuur() {
    const f = frame.trim();
    if (!f || dubbel || bezig) return;
    setBezig(true);
    const r: RetourItem = { id: nieuwId(), frame: f, type: "", voorziening: "", reden: "", status: "verstuurd", klaar: vandaag(), verstuurd: vandaag(), wie: naam || "", fotos: 0 };
    const oud = alle;
    setLijst([r, ...oud]);
    try {
      await bewaarRetour(r);
      let n = 0, misser = "";
      for (const d of nieuweFotos) { try { await slaFotoOp(r.id, d, naam || ""); n++; } catch (e) { misser = reden(e); } }
      if (n) { const met = { ...r, fotos: n }; await bewaarRetour(met); setLijst((o) => (o || []).map((x) => (x.id === r.id ? met : x))); }
      if (misser) toon(`Frame ${f} is opgeslagen, maar de foto niet: ${misser}`);
      else toon(n ? `Frame ${f} verstuurd met ${n === 1 ? "foto" : `${n} foto’s`}` : `Frame ${f} verstuurd naar Wellco`);
      setFrame(""); setNieuweFotos([]);
    } catch (e) { setLijst(oud); toon(`Niet opgeslagen: ${(e as Error).message}`); }
    setBezig(false);
  }

  async function openFotos(r: RetourItem) {
    setGroot(null); setBekijk(r); setFotos(r.fotos && REMOTE ? null : []);
    if (r.fotos && REMOTE) { try { setFotos(await haalFotos(fotoSleutel(r.id))); } catch (e) { setFotos([]); toon(`Foto’s konden niet worden geladen: ${reden(e)}`); } }
  }

  async function telBij(r: RetourItem, n: number) {
    const met = { ...r, fotos: Math.max(0, n) };
    setLijst((o) => (o || []).map((x) => (x.id === r.id ? met : x)));
    setBekijk(met);
    await bewaarRetour(met).catch(() => undefined);
  }

  function kiesFotoVoor(r: RetourItem) { doel.current = r; kiesErbij.current?.click(); }

  async function fotoErbij(l: FileList | null) {
    const r = doel.current; const b = kiesBestanden(l);
    if (!r || !b.length) return;
    setBezig(true);
    const nieuw: Foto[] = [];
    for (const f of b) {
      try { nieuw.push(await slaFotoOp(r.id, await verkleinFoto(f, MAAT, KWALITEIT), naam || "")); }
      catch (e) { toon(`Foto niet opgeslagen: ${reden(e)}`); }
    }
    if (nieuw.length) {
      const open = bekijk?.id === r.id;
      const alles = [...(open ? fotos || [] : []), ...nieuw];
      if (open) setFotos(alles);
      const met = { ...r, fotos: (open ? alles.length : (r.fotos || 0) + nieuw.length) };
      setLijst((o) => (o || []).map((x) => (x.id === r.id ? met : x)));
      if (open) setBekijk(met);
      try { await bewaarRetour(met); toon(nieuw.length === 1 ? "Foto opgeslagen" : `${nieuw.length} foto’s opgeslagen`); }
      catch (e) { toon(`Foto staat er, maar de lijst is niet bijgewerkt: ${reden(e)}`); }
    }
    setBezig(false);
  }

  async function fotoWeg(f: Foto) {
    const r = bekijk; if (!r) return;
    try { await verwijderFoto(f.id); const rest = (fotos || []).filter((x) => x.id !== f.id); setFotos(rest); setGroot(null); await telBij(r, rest.length); toon("Foto verwijderd"); }
    catch (e) { toon(`Verwijderen mislukt: ${reden(e)}`); }
  }

  return (
    <div className="pagina pagina-smal rt">
      <PaginaKop boven="Wellco" titel="Retour Wellco" />
      <p className="rt-uitleg">Stoelen die we niet meer gebruiken gaan direct retour naar Wellco. Vul het framenummer in, zet er eventueel een foto bij en hij staat meteen op verstuurd.</p>

      <div className="rt-tellers rt-tellers-2">
        <div className="rt-teller"><b>{lijst ? alle.length + RETOUR_EERDER : "—"}</b><span>Totaal verstuurd</span></div>
        <div className="rt-teller"><b>{dezeMaand}</b><span>Deze maand</span></div>
      </div>

      {magBewerken && (
        <section className="kaart rt-nieuw" aria-label="Stoel retour sturen">
          <h2>Stoel retour sturen</h2>
          <label className="veld"><span className="veld-label">Framenummer</span>
            <input className="mono" value={frame} onChange={(e) => setFrame(e.target.value)} placeholder="Bijv. WC123456" autoComplete="off" onKeyDown={(e) => { if (e.key === "Enter") void verstuur(); }} />
            {dubbel ? <span className="veld-hint rt-let">Dit frame is al verstuurd op {datum(wanneer(dubbel))}.</span> : null}
          </label>
          <div className="rt-fotorij">
            {nieuweFotos.map((d, i) => (
              <span key={i} className="rt-nfoto"><img src={d} alt={`Foto ${i + 1}`} />
                <button type="button" onClick={() => setNieuweFotos((o) => o.filter((_, j) => j !== i))} aria-label="Foto weghalen"><Icon naam="kruis" maat={14} /></button></span>
            ))}
            {nieuweFotos.length < 6 && (
              <button type="button" className="rt-fotoknop" onClick={() => kiesNieuw.current?.click()}><Icon naam="camera" maat={22} /><span>{nieuweFotos.length ? "Nog een" : "Foto"}</span></button>
            )}
            <input ref={kiesNieuw} type="file" accept="image/*" multiple hidden onChange={(e) => { void fotosKiezen(e.target.files); e.target.value = ""; }} />
          </div>
          <button type="button" className="knop knop-rood rt-voeg" disabled={!frame.trim() || !!dubbel || bezig} onClick={verstuur}>
            <Icon naam="vink" maat={18} /> {bezig ? "Opslaan…" : "Verstuurd naar Wellco"}
          </button>
        </section>
      )}

      <label className="rt-zoek"><Icon naam="zoek" maat={18} /><input className="rt-zoek-in" value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoek op framenummer" aria-label="Zoeken" /></label>

      {lijst === null ? <p className="rt-uitleg">Laden…</p>
        : fout ? <Leeg titel="De lijst kon niet worden geladen" tekst={fout} />
        : groepen.length === 0 ? <Leeg titel={zoek ? "Niets gevonden" : "Nog geen framenummers"} tekst={magBewerken && !zoek ? "Vul hierboven een framenummer in." : undefined} />
        : groepen.map(([k, rijen]) => (
          <section key={k} className="rt-groep">
            <h3 className="rt-maand">{maandNaam(k)}<span>{rijen.length}</span></h3>
            <ul className="rt-lijst">
              {rijen.map((r) => (
                <li key={r.id} className={`kaart rt-item${r.fotos ? " rt-met-foto" : ""}`}>
                  <Duim r={r} open={openFotos} kies={magBewerken ? kiesFotoVoor : undefined} />
                  <div className="rt-tekst">
                    <span className="rt-frame mono">{r.frame}</span>
                    <small className="rt-datum">Verstuurd {datum(wanneer(r))}{r.wie ? ` · ${r.wie}` : ""}</small>
                  </div>
                  {magBewerken && <button type="button" className="icoonknop icoonknop-rood" onClick={() => setWeg(r)} aria-label={`Frame ${r.frame} verwijderen`} title="Verwijderen"><Icon naam="prullenbak" maat={18} /></button>}
                </li>
              ))}
            </ul>
          </section>
        ))}


      <input ref={kiesErbij} type="file" accept="image/*" multiple hidden onChange={(e) => { void fotoErbij(e.target.files); e.target.value = ""; }} />
      <Sheet titel={bekijk ? `Frame ${bekijk.frame}` : ""} open={!!bekijk} sluit={() => { setBekijk(null); setGroot(null); }}
        voet={magBewerken ? <button type="button" className="knop knop-zacht" disabled={bezig} onClick={() => bekijk && kiesFotoVoor(bekijk)}><Icon naam="camera" maat={18} /> {bezig ? "Opslaan…" : "Foto toevoegen"}</button> : undefined}>
        {groot ? (
          <div className="rt-groot">
            <img src={groot.data} alt={`Frame ${bekijk?.frame}`} />
            <div className="rt-groot-k">
              <button type="button" className="knop knop-zacht" onClick={() => setGroot(null)}>Terug</button>
              {magBewerken && <button type="button" className="knop knop-zacht rt-let" onClick={() => fotoWeg(groot)}><Icon naam="prullenbak" maat={16} /> Foto weg</button>}
            </div>
          </div>
        ) : fotos === null ? <p>Foto’s laden…</p>
          : fotos.length === 0 ? <p>Nog geen foto bij dit frame.</p>
          : <div className="rt-galerij">{fotos.map((f) => <button key={f.id} type="button" onClick={() => setGroot(f)}><img src={f.data} alt="" /></button>)}</div>}
        <p className="rt-sheet-sub">Verstuurd {bekijk ? datum(wanneer(bekijk)) : ""}{bekijk?.wie ? ` · ${bekijk.wie}` : ""}</p>
      </Sheet>

      <Sheet titel="Uit de lijst halen?" open={!!weg} sluit={() => setWeg(null)}
        voet={<><button type="button" className="knop knop-zacht" onClick={() => setWeg(null)}>Annuleren</button>
          <button type="button" className="knop knop-rood" onClick={async () => {
            const r = weg; setWeg(null); if (!r) return; const oud = alle;
            setLijst(oud.filter((x) => x.id !== r.id));
            try {
              await verwijderRetour(r.id); toon(`Frame ${r.frame} verwijderd`);
              if (r.fotos) haalFotos(fotoSleutel(r.id)).then((f) => Promise.all(f.map((x) => verwijderFoto(x.id)))).catch(() => undefined);
            } catch (e) { setLijst(oud); toon(`Niet verwijderd: ${(e as Error).message}`); }
          }}>Verwijderen</button></>}>
        <p>Frame {weg?.frame} verdwijnt uit de retourlijst{weg?.fotos ? ", samen met de foto’s" : ""}.</p>
      </Sheet>
    </div>
  );
}
