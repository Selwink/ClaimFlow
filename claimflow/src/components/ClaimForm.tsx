import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Claim, Status } from "../lib/types";
import { STATUS_LABEL } from "../lib/types";
import { prijsVoor, titelVan, zoekDubbel } from "../lib/claims";
import { euro, parseBedrag } from "../lib/format";
import { useStore } from "../state/Store";
import { onderdeelUitStoring } from "../lib/lgar";
import { Icon } from "./Icon";
import { isOudeNaam, levNaam } from "../lib/levnamen";
import { DigitaleBon } from "./Bonnen";
import { LevAvatar } from "../pages/Leveranciers";

function Veld({ label, children, breed, hint }: { label: string; children: ReactNode; breed?: boolean; hint?: ReactNode }) {
  return (
    <label className={`veld${breed ? " veld-breed" : ""}`}>
      <span className="veld-label">{label}</span>
      {children}
      {hint && <span className="veld-hint">{hint}</span>}
    </label>
  );
}

interface Props {
  start: Claim;
  knop: string;
  bezig?: boolean;
  onBewaar: (c: Claim) => void;
  onAnnuleer?: () => void;
  herkend?: Set<keyof Claim>;
}

/** Full claim form, used for "zelf invullen", reviewing an imported LGAR and editing. */
export function ClaimForm({ start, knop, bezig, onBewaar, onAnnuleer, herkend }: Props) {
  const { inst, claims } = useStore();
  const [c, setC] = useState<Claim>(start);
  const [bedragTekst, setBedragTekst] = useState(start.bedrag != null && start.bedrag !== 0 ? String(start.bedrag).replace(".", ",") : "");
  const [bedragZelf, setBedragZelf] = useState(start.bedrag != null && start.bedrag !== 0);
  const [fout, setFout] = useState("");

  const zet = <K extends keyof Claim>(k: K, waarde: Claim[K]) => setC((o) => {
    const v = (k === "leverancier" && typeof waarde === "string" && isOudeNaam(waarde) ? levNaam(waarde) : waarde) as Claim[K];
    const n = { ...o, [k]: v };
    if (k === "leverancier" && typeof v === "string" && inst.uitbesteedLev.some((l) => l.toLowerCase() === v.trim().toLowerCase())) {
      n.uitbesteed = true;
      if (!o.status || o.status === "nieuw") n.status = "gehonoreerd";
    }
    if (k === "storing" && typeof v === "string") { const vast = onderdeelUitStoring(v); if (vast) n.onderdeel = vast; }
    return n;
  });

  const vast = prijsVoor([c.storing, c.type, c.onderdeel].filter(Boolean).join(" "), inst);
  const bedrag = bedragZelf ? parseBedrag(bedragTekst) : vast?.bedrag ?? parseBedrag(bedragTekst);
  const dubbel = useMemo(() => zoekDubbel(c, claims), [c, claims]);
  const leveranciers = useMemo(() => [...new Set([...inst.leveranciers, ...claims.map((x) => x.leverancier || "").filter(Boolean)])].sort(), [inst, claims]);
  const mark = (k: keyof Claim) => (herkend?.has(k) ? " herkend" : "");

  const verstuur = (e: FormEvent) => {
    e.preventDefault();
    if (!c.type?.trim() && !c.onderdeel?.trim()) { setFout("Vul een type of onderdeel in."); return; }
    if (!/^\d{4}-\d{2}$/.test(c.periode || "")) { setFout("Kies de maand van de claim."); return; }
    setFout("");
    // The inkoop field holds only the number: right of a slash if there is one, otherwise the first number.
    const ruw = (c.inkoopnummer || "").trim();
    const inkoop = ruw ? (ruw.includes("/") ? ruw.split("/").pop() : ruw)?.match(/\d+/)?.[0] : undefined;
    onBewaar({ ...c, type: c.type?.trim(), onderdeel: c.onderdeel?.trim() || c.type?.trim(), bedrag, inkoopnummer: inkoop });
  };

  const vaak = useMemo(() => {
    const n = new Map<string, number>(); claims.forEach((x) => { const l = (x.leverancier || "").trim(); if (l) n.set(l, (n.get(l) || 0) + 1); });
    return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([l]) => l);
  }, [claims]);
  const vol = (k: keyof Claim) => (String(c[k] ?? "").trim() ? " vol" : "");
  const STATUS_KLEUR: Record<string, string> = { nieuw: "#3FB2C6", ingediend: "#E8A91C", gehonoreerd: "#1E9A5A", afgewezen: "#D3261D" };

  // Ctrl/Cmd+S saves on the web version
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const t = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); formRef.current?.requestSubmit(); } };
    addEventListener("keydown", t); return () => removeEventListener("keydown", t);
  }, []);
  const st = (c.status || "nieuw") as Status;
  const titel = c.type?.trim() || c.onderdeel?.trim() || "Nieuwe claim";

  return (
    <div className="cf2-wrap">
    <form ref={formRef} className="formulier cf2" onSubmit={verstuur} noValidate>
      <div className="cf2-held" style={{ ["--k" as string]: STATUS_KLEUR[st] || "#3E4A66" }}>
        <LevAvatar naam={c.leverancier?.trim() || "?"} />
        <div className="cf2-held-t"><b>{titel}</b><small>{[c.leverancier?.trim(), c.onderdeel?.trim() && c.onderdeel.trim() !== titel ? c.onderdeel.trim() : "", c.inkoopnummer ? `ink ${c.inkoopnummer}` : ""].filter(Boolean).join(" · ") || "Vul hieronder de gegevens in"}</small></div>
        <div className="cf2-held-r"><b>{bedrag ? euro(bedrag) : "€ —"}</b><span><i />{STATUS_LABEL[st]}</span></div>
      </div>
      <section className="cf2-blok cf2-storing">
        <h3><span className="cf2-ic" style={{ ["--k" as string]: "#D3261D" }}><Icon naam="waarschuwing" maat={17} /></span>Wat is er kapot?</h3>
        <textarea id="cf-storing" className={`${mark("storing")}${vol("storing")}`} rows={3} value={c.storing || ""} onChange={(e) => zet("storing", e.target.value)} placeholder="Bijv. kolom maakt geluid, wiel slingert…" aria-label="Storing" />
      </section>

      <section className="cf2-blok">
        <h3><span className="cf2-ic" style={{ ["--k" as string]: "#3FB2C6" }}><Icon naam="formulier" maat={17} /></span>Hulpmiddel</h3>
        <div className="cf2-raster">
          <Veld label="Type"><input id="cf-type" className={`${mark("type")}${vol("type")}`} value={c.type || ""} onChange={(e) => zet("type", e.target.value)} placeholder="Bijv. Vela 700E" autoComplete="off" /></Veld>
          <Veld label="Onderdeel"><input className={`${mark("onderdeel")}${vol("onderdeel")}`} value={c.onderdeel || ""} onChange={(e) => zet("onderdeel", e.target.value)} placeholder="Bijv. kolom, wiel" /></Veld>
          <Veld label="Leverancier" breed>
            <input id="cf-leverancier" className={`${mark("leverancier")}${vol("leverancier")}`} list="lev-lijst" value={c.leverancier || ""} onChange={(e) => zet("leverancier", e.target.value)} placeholder="Kies hieronder of typ" />
            <datalist id="lev-lijst">{leveranciers.map((l) => <option key={l} value={l} />)}</datalist>
          </Veld>
          {vaak.length > 0 && <div className="cf2-chips veld-breed" role="group" aria-label="Snel kiezen">{vaak.map((l) => (
            <button key={l} type="button" aria-pressed={(c.leverancier || "").trim().toLowerCase() === l.toLowerCase()} onClick={() => zet("leverancier", l)}>{l}</button>))}</div>}
          <div className="veld veld-breed"><span className="veld-label">Monteur</span>
            <div className="cf2-keus" role="radiogroup" aria-label="Monteur">
              {(["binnen", "buiten"] as const).map((l) => (
                <button key={l} type="button" role="radio" aria-checked={(c.locatie || "binnen") === l} onClick={() => zet("locatie", l)}>
                  {l === "binnen" ? "Binnenmonteur" : "Buitenmonteur"}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="cf2-blok">
        <h3><span className="cf2-ic" style={{ ["--k" as string]: "#3E4A66" }}><Icon naam="document" maat={17} /></span>Nummers</h3>
        <div className="cf2-raster cf2-twee">
          <Veld label="Inkoopnummer"><input id="cf-inkoopnummer" className={`mono${mark("inkoopnummer")}${vol("inkoopnummer")}`} inputMode="numeric" value={c.inkoopnummer || ""} onChange={(e) => zet("inkoopnummer", e.target.value)} placeholder="—" /></Veld>
          <Veld label="Framenummer"><input id="cf-frame" className={`mono${mark("frame")}${vol("frame")}`} value={c.frame || ""} onChange={(e) => zet("frame", e.target.value)} placeholder="—" /></Veld>
          <Veld label="Voorziening"><input className={`mono${mark("voorziening")}${vol("voorziening")}`} value={c.voorziening || ""} onChange={(e) => zet("voorziening", e.target.value)} placeholder="—" /></Veld>
          <Veld label="Bouwjaar"><input className={`${mark("aankoop")}${vol("aankoop")}`} value={c.aankoop || ""} onChange={(e) => zet("aankoop", e.target.value)} placeholder="jaar of datum" /></Veld>
        </div>
      </section>

      <section className="cf2-blok">
        <h3><span className="cf2-ic" style={{ ["--k" as string]: "#1E9A5A" }}><Icon naam="euro" maat={17} /></span>Claim</h3>
        <div className="cf2-raster">
          <Veld label="Bedrag" breed hint={vast && !bedragZelf ? <span className="t-turk">Vast bedrag {euro(vast.bedrag)} bij “{vast.woord}”</span> : "Leeg laten als het bedrag later volgt."}>
            <div className="cf2-bedrag"><span>€</span>
              <input id="cf-bedrag" className={`mono${bedrag ? " vol" : ""}`} inputMode="decimal" value={!bedragZelf && vast ? String(vast.bedrag) : bedragTekst}
                onChange={(e) => { setBedragTekst(e.target.value); setBedragZelf(true); }} placeholder="0,00" />
            </div>
          </Veld>
          <div className="cf2-raster cf2-twee veld-breed">
            <Veld label="Maand"><input type="month" className={vol("periode")} value={c.periode || ""} onChange={(e) => zet("periode", e.target.value)} required /></Veld>
            <Veld label="Ingediend op"><input id="cf-datum" type="date" className={vol("datum")} value={c.datum || ""} onChange={(e) => zet("datum", e.target.value || null)} /></Veld>
          </div>
          <div className="veld veld-breed"><span className="veld-label">Status</span>
            <div className="cf2-status" role="radiogroup" aria-label="Status">
              {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                <button key={s} type="button" role="radio" aria-checked={(c.status || "nieuw") === s} style={{ ["--k" as string]: STATUS_KLEUR[s] || "#3E4A66" }} onClick={() => zet("status", s)}><i />{STATUS_LABEL[s]}</button>))}
            </div>
          </div>
          <label className="cf2-schakel veld-breed">
            <input type="checkbox" checked={!!c.uitbesteed} onChange={(e) => zet("uitbesteed", e.target.checked)} />
            <span className="cf2-knopje" aria-hidden="true" />
            <span><b>Uitbesteed</b><small>Leverancier handelt zelf af, telt niet mee in de termijn</small></span>
          </label>
          <Veld label="Bijzonderheden" breed><textarea rows={2} className={vol("bijzonderheden")} value={c.bijzonderheden || ""} onChange={(e) => zet("bijzonderheden", e.target.value)} placeholder="Optioneel" /></Veld>
        </div>
      </section>

      {dubbel.length > 0 && (
        <div className="melding melding-oker" role="alert">
          <Icon naam="waarschuwing" />
          <div><b>Lijkt al te bestaan</b>
            {dubbel.slice(0, 3).map((d) => <span key={d.claim.id}><Link to={`/claims/${d.claim.id}`}>{titelVan(d.claim)}</Link> — zelfde {d.waarom}</span>)}
          </div>
        </div>
      )}
      {fout && <div className="melding melding-rood" role="alert"><Icon naam="waarschuwing" /><div>{fout}</div></div>}

      <div className="cf2-voet">
        {onAnnuleer && <button type="button" className="cf2-annuleer" onClick={onAnnuleer}>Annuleren</button>}
        <button type="submit" className="cf2-opslaan" disabled={bezig}>{bezig ? "Bezig…" : knop} <Icon naam="vink" maat={18} /></button>
        <kbd className="cf2-kbd">Ctrl S</kbd>
      </div>
    </form>
    <aside className="cf2-zij" aria-label="Voorbeeld van de bon">
      <span className="cf2-zij-kop"><i />Live voorbeeld</span>
      <div className="bonnen bon-ingebed"><DigitaleBon claim={{ ...c, bedrag }} magBewerken={false} kies={() => undefined} stil /></div>
      <p className="cf2-zij-tip">Zo komt de bon in de claim te staan. Alles wat je links typt, zie je hier meteen terug.</p>
    </aside>
    </div>
  );
}
