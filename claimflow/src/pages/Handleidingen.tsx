import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { useStore } from "../state/Store";
import { useToast } from "../state/Toast";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop } from "../components/ui";
import { bewaarHandleiding, haalHandleiding, haalHandleidingen, verwijderHandleiding, type HandleidingInfo } from "../lib/api";

const sleutel = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "handleiding";
const leesAls = (f: File) => new Promise<string>((ok, nee) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => nee(r.error); r.readAsDataURL(f); });

/** Manuals for customers (pdf), stored behind the login and only visible to Selwin. */
export function Handleidingen() {
  const { naam } = useStore();
  const toast = useToast();
  const [lijst, setLijst] = useState<HandleidingInfo[] | null>(null);
  const [bezig, setBezig] = useState("");
  const [open, setOpen] = useState<{ id: string; url: string } | null>(null);
  const kies = useRef<HTMLInputElement>(null);
  const mag = naam.trim().toLowerCase() === "selwin";
  const laad = () => haalHandleidingen().then(setLijst).catch(() => setLijst([]));
  useEffect(() => { if (mag) void laad(); }, [mag]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (open) URL.revokeObjectURL(open.url); }, [open]);
  if (!mag) return <Navigate to="/" replace />;

  const upload = async (f?: File) => {
    if (!f) return;
    if (f.type !== "application/pdf" && !/\.pdf$/i.test(f.name)) { toast("Kies een pdf-bestand"); return; }
    if (f.size > 3_000_000) { toast("Dit bestand is te groot (max. ongeveer 3 MB)"); return; }
    const titel = f.name.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ").trim();
    setBezig("Opslaan…");
    try { const data = (await leesAls(f)).replace(/^data:[^;]*;/, "data:application/pdf;"); await bewaarHandleiding(sleutel(titel), titel, data); toast("Handleiding opgeslagen"); await laad(); }
    catch (e) { toast(e instanceof Error ? e.message : "Opslaan lukte niet"); }
    finally { setBezig(""); }
  };
  const bekijk = async (h: HandleidingInfo) => {
    setBezig(h.id);
    try {
      const data = await haalHandleiding(h.id);
      const bin = atob(data.split(",")[1]); const buf = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      setOpen({ id: h.id, url: URL.createObjectURL(new Blob([buf], { type: "application/pdf" })) });
    } catch { toast("Openen lukte niet"); } finally { setBezig(""); }
  };
  const weg = async (h: HandleidingInfo) => {
    if (!window.confirm(`"${h.titel}" verwijderen?`)) return;
    try { await verwijderHandleiding(h.id); toast("Verwijderd"); if (open?.id === h.id) setOpen(null); await laad(); } catch { toast("Verwijderen lukte niet"); }
  };

  return (
    <div className="pagina hl">
      <PaginaKop boven="Alleen voor jou" titel="Handleidingen">
        <button type="button" className="knop knop-rood" disabled={!!bezig} onClick={() => kies.current?.click()}><Icon naam="upload" maat={18} /> {bezig === "Opslaan…" ? "Opslaan…" : "Pdf toevoegen"}</button>
      </PaginaKop>
      <input ref={kies} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      <p className="hl-uitleg"><Icon naam="slot" maat={15} /> Alleen jij ziet deze pagina. De pdf's staan achter de inlog, niet op de openbare site.</p>
      {lijst === null ? <p className="t-zacht">Laden…</p> : lijst.length === 0 ? (
        <Leeg titel="Nog geen handleidingen" tekst="Tik op Pdf toevoegen en kies een handleiding." />
      ) : (
        <div className="hl-lijst">
          {lijst.sort((a, b) => a.titel.localeCompare(b.titel)).map((h) => (
            <article key={h.id} className={`hl-kaart${open?.id === h.id ? " aan" : ""}`}>
              <span className="hl-ic"><Icon naam="document" maat={22} /></span>
              <span className="hl-t"><b>{h.titel}</b><small>{h.datum ? new Date(h.datum).toLocaleDateString("nl-NL", { day: "numeric", month: "short", year: "numeric" }) : ""} · {Math.max(1, Math.round((h.grootte * 0.75) / 1024))} kB</small></span>
              <button type="button" className="knop knop-zacht" disabled={bezig === h.id} onClick={() => void bekijk(h)}>{bezig === h.id ? "…" : "Openen"}</button>
              <button type="button" className="hl-weg" aria-label={`${h.titel} verwijderen`} onClick={() => void weg(h)}><Icon naam="prullenbak" maat={16} /></button>
            </article>
          ))}
        </div>
      )}
      {open && (
        <section className="hl-kijk">
          <div className="hl-kijk-kop"><b>{lijst?.find((x) => x.id === open.id)?.titel}</b>
            <a className="knop knop-zacht" href={open.url} download={`${lijst?.find((x) => x.id === open.id)?.titel || "handleiding"}.pdf`}><Icon naam="download" maat={16} /> Downloaden</a>
            <a className="knop knop-zacht" href={open.url} target="_blank" rel="noreferrer"><Icon naam="extern" maat={16} /> Nieuw tabblad</a>
            <button type="button" className="knop knop-zacht" onClick={() => setOpen(null)}>Sluiten</button></div>
          <iframe title="Handleiding" src={open.url} />
        </section>
      )}
    </div>
  );
}
