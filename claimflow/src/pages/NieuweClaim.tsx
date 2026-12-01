import { useEffect, useRef, useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import type { Claim } from "../lib/types";
import { CONFIG } from "../lib/config";
import { useStore } from "../state/Store";
import { metRegel } from "../lib/claims";
import { datum, dezeMaand, nieuwId, vandaag } from "../lib/format";
import { zoekDubbel } from "../lib/claims";
import { kortStoring, leesBestand, leesVelden, onderdeelUitStoring } from "../lib/lgar";
import { leesMelding } from "../lib/lgarMelding";
import type { LgarMelding } from "../lib/types";
import { mailNieuweClaim } from "../lib/mail";
import { neemBestand } from "../lib/overdracht";
import { ClaimForm } from "../components/ClaimForm";
import { Icon } from "../components/Icon";
import { Bovenschrift, Leeg } from "../components/ui";
import { levNaam } from "../lib/levnamen";
import { bonWacht, slaBonOp } from "../components/Bonnen";
import { useToast } from "../state/Toast";
import { toonClaimPop } from "../components/ClaimPop";
import { Typ } from "../components/Typ";

type Stap = "kies" | "formulier-uit" | "inlezen" | "controle" | "zelf";
/** The fields shown on the scan card, in the order of the LGAR form. */
const SCAN_VELDEN: Array<keyof Claim> = ["leverancier", "inkoopnummer", "frame", "type", "storing", "aankoop", "voorziening"];
const VELD_LABEL: Partial<Record<keyof Claim, string>> = {
  type: "Type", onderdeel: "Onderdeel", leverancier: "Leverancier", inkoopnummer: "Inkoopnummer", voorziening: "Voorzieningnummer",
  frame: "Framenummer", aankoop: "Aankoopdatum", storing: "Storing", nummer: "Claimnummer",
};

function leegClaim(): Claim {
  return { id: nieuwId(), periode: dezeMaand(), datum: vandaag(), status: "nieuw", locatie: "binnen", uitbesteed: false, notities: [] };
}

export function NieuweClaim() {
  const nav = useNavigate();
  const { bewaar, naam, inst, claims, magBewerken } = useStore();
  const [stap, setStap] = useState<Stap>("kies");
  const [start, setStart] = useState<Claim>(leegClaim);
  const [bon, setBon] = useState<File | null>(null);
  const bonKies = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [bron, setBron] = useState<{ naam: string; tijd: number; herkend: Set<keyof Claim>; ocr: boolean } | null>(null);
  const [voortgang, setVoortgang] = useState<{ stap: string; deel?: number }>({ stap: "" });
  // after a scan the claim and the LGAR are saved by themselves after a short countdown, unless someone wants to check first
  const [auto, setAuto] = useState<number | null>(null);
  const [geenAuto, setGeenAuto] = useState("");
  const formRef = useRef<HTMLDivElement>(null);
  const vanzelf = useRef(false);
  // the supplier's LGAR confirmation mail, when that is what was scanned: stored with the claim on save
  const melding = useRef<LgarMelding | null>(null);
  useEffect(() => {
    if (auto == null) return;
    if (auto <= 0) { setAuto(null); vanzelf.current = true; formRef.current?.querySelector("form")?.requestSubmit(); return; }
    const t = window.setTimeout(() => setAuto((a) => (a == null ? null : a - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [auto]);
  const [voorbeeld, setVoorbeeld] = useState<{ url: string; naam: string } | null>(null);
  useEffect(() => () => { if (voorbeeld) URL.revokeObjectURL(voorbeeld.url); }, [voorbeeld]);
  const [fout, setFout] = useState("");
  const [sleep, setSleep] = useState(false);
  const [bezig, setBezig] = useState(false);
  const bestand = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  // a file dropped on the Home LGAR card is read in right away
  const leesInRef = useRef<(f?: File | null) => Promise<void>>(async () => {});
  useEffect(() => { const f = neemBestand(); if (f) void leesInRef.current(f); }, []);

  if (!magBewerken) return <div className="pagina"><Leeg titel="Alleen voor beheerders" tekst="Log in als beheerder om claims toe te voegen." /></div>;

  const leesIn = async (f?: File | null) => {
    if (!f) return;
    setFout(""); setStap("inlezen"); setVoortgang({ stap: "Bestand openen" });
    setVoorbeeld(f.type.startsWith("image/") ? { url: URL.createObjectURL(f), naam: f.name || "Foto" } : { url: "", naam: f.name || "Bestand" });
    const t0 = performance.now();
    try {
      const { tekst, ocr } = await leesBestand(f, (stap, deel) => setVoortgang({ stap, deel }));
      const lev = [...new Set([...inst.leveranciers, ...claims.map((c) => c.leverancier || "").filter(Boolean)])];
      const velden = leesVelden(tekst, [...lev, "Wellco"]);
      if (velden.leverancier) velden.leverancier = levNaam(velden.leverancier);
      // The supplier's LGAR confirmation mail has its own layout: read it with its own rules and fill the claim from it.
      const mel = leesMelding(tekst);
      melding.current = null;
      if (mel.order || mel.categorie || mel.product) {
        melding.current = mel;
        const bekend = lev.find((l) => new RegExp(`(?:^|[^a-z])${l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:[^a-z]|$)`, "i").test(`${mel.type || ""} ${(mel.artikelen || []).map((a) => a.omschrijving).join(" ")}`));
        // a value with digits is the invoice/packing slip number from "Factuurnr/Pakbonnr leverancier", never a supplier
        if (velden.leverancier && /\d/.test(velden.leverancier)) delete velden.leverancier;
        if (!velden.leverancier && bekend) velden.leverancier = bekend;
        // still unknown: the supplier most used for this brand in earlier claims (e.g. "Vela ..." → the usual Vela supplier)
        const merk = (mel.type || "").split(" ")[0]?.toLowerCase();
        if (!velden.leverancier && merk && merk.length > 2) {
          const tel = new Map<string, number>();
          claims.forEach((c) => { if (c.leverancier && (c.type || "").toLowerCase().startsWith(merk)) tel.set(c.leverancier, (tel.get(c.leverancier) || 0) + 1); });
          const top = [...tel.entries()].sort((a, b) => b[1] - a[1])[0];
          if (top) velden.leverancier = top[0];
        }
        if (mel.type) velden.type = mel.type;
        if (mel.frame) velden.frame = mel.frame;
        if (mel.voorziening) velden.voorziening = mel.voorziening;
        if (mel.aankoop) velden.aankoop = mel.aankoop;
        if (mel.storing) {
          const ond = onderdeelUitStoring(mel.storing);
          if (ond) velden.onderdeel = ond;
          velden.storing = kortStoring(mel.storing, velden.onderdeel) || mel.storing;
          velden.bijzonderheden = mel.storing;
        }
      }
      const herkend = new Set(Object.keys(velden).filter((k) => velden[k as keyof Claim]) as Array<keyof Claim>);
      if (!herkend.size) throw new Error("leeg");
      const c = { ...leegClaim(), ...velden };
      if (velden.type && !velden.onderdeel) c.onderdeel = velden.type;
      if (inst.uitbesteedLev.some((l) => l.toLowerCase() === (c.leverancier || "").toLowerCase())) { c.uitbesteed = true; c.status = "gehonoreerd"; }
      setStart(c);
      setBon(f);
      setBron({ naam: f.name || "Foto", tijd: (performance.now() - t0) / 1000, herkend, ocr });
      setStap("controle");
      const dubbel = zoekDubbel(c as Claim, claims).length > 0;
      const kanAuto = !!(c.type || c.onderdeel) && !!c.leverancier && !dubbel;
      setAuto(kanAuto ? 4 : null);
      setGeenAuto(kanAuto ? "" : dubbel ? "Niet automatisch toegevoegd: deze bon lijkt op een claim die al bestaat. Controleer hieronder." : "Niet automatisch toegevoegd: leverancier of type ontbreekt. Vul het hieronder aan.");
    } catch {
      setFout("Er kon niets uit dit bestand gelezen worden. Maak de foto recht van boven, met goed licht en het hele formulier in beeld — of vul de claim zelf in.");
      setStap("kies");
    }
  };

  const opslaan = async (c: Claim) => {
    const automatisch = vanzelf.current; vanzelf.current = false;
    setAuto(null);
    setBezig(true);
    const bronTekst = bron ? (bron.ocr ? "LGAR gescand" : "LGAR-pdf") : "zelf ingevuld";
    let nieuw = metRegel(c, bron ? `Claim vastgelegd uit ${bron.ocr ? "scan van " : ""}${bron.naam}` : "Claim aangemaakt", naam);
    if (bron && melding.current) nieuw = metRegel(nieuw, `LGAR-melding vastgelegd${melding.current.order ? ` · order ${melding.current.order}` : ""}`, naam, { soort: "lgar", lgar: melding.current });
    const ok = await bewaar([nieuw], "Claim vastgelegd", { verwijder: c.id });
    if (!ok) { setBezig(false); return; }
    // the receipt is stored with the claim before the claim opens, so it is there straight away
    let bonOk = false;
    if (bon) {
      try { const pag = await slaBonOp(c.id, bon, naam); bonOk = pag.length > 0; if (!bonOk) toast("De bon kon niet als afbeelding worden opgeslagen"); }
      catch (e) { bonWacht(c.id, bon, e instanceof Error && e.message ? e.message : "onbekende fout"); }
    }
    setBezig(false);
    const wat = [nieuw.leverancier, nieuw.type || nieuw.onderdeel].filter(Boolean).join(" · ");
    if (bron) toonClaimPop("LGAR succesvol toegevoegd", [wat, bonOk ? "bon bewaard" : ""].filter(Boolean).join(" · ") || undefined, "nieuw");
    else toonClaimPop("Claim vastgelegd", wat || undefined, "nieuw");
    if (inst.nieuwmail) void mailNieuweClaim(nieuw, bronTekst, naam).then((r) => { if (r && !r.ok) toast(`Mail niet verstuurd: ${r.bericht}. Kijk in Profiel → E-mailmeldingen.`); else if (r?.activatie) toast("Mail wacht op activatie: klik in je inbox op Activate Form"); });
    // saved by itself after a scan: the page closes and you are back on Home; saved by hand: the claim opens
    nav(automatisch ? "/" : `/claims/${c.id}`, { replace: true });
  };

  const drop = (e: DragEvent) => { e.preventDefault(); setSleep(false); void leesIn(e.dataTransfer.files[0]); };
  const stapNr = stap === "kies" || stap === "formulier-uit" ? 1 : 2;


  leesInRef.current = leesIn;
  return (
    <div className="pagina pagina-smal nieuw" onDragOver={(e) => { e.preventDefault(); setSleep(true); }} onDragLeave={() => setSleep(false)} onDrop={drop}>
      <div className="stappen" role="img" aria-label={`Stap ${stapNr} van 3`}>{[1, 2, 3].map((n) => <i key={n} className={n <= stapNr ? "aan" : ""} />)}</div>
      <Bovenschrift rood>Stap {stapNr} van 3 · {stap === "controle" ? "LGAR" : stap === "zelf" ? "Zelf invullen" : "Nieuwe claim"}</Bovenschrift>

      {(stap === "kies" || stap === "formulier-uit") && (
        <>
          <h1 className="nieuw-titel">Nieuwe claim.<br /><span>Hoe wil je beginnen?</span></h1>
          {fout && <div className="melding melding-rood" role="alert"><Icon naam="waarschuwing" /><div>{fout}</div></div>}
          <section className="nc-scan">
            <div className="nc-beeld" aria-hidden="true">
              <div className="nc-bon"><b>LGAR · Garantiebon</b><i /><i /><i /><i className="kort" /><span>€ 780,00</span></div>
              <span className="nc-straal" />
              <span className="nc-hoek h1" /><span className="nc-hoek h2" /><span className="nc-hoek h3" /><span className="nc-hoek h4" />
            </div>
            <div className="nc-tekst">
              <b>Scan de LGAR-bon</b>
              <p>Maak een foto of kies de pdf. Leverancier, nummers, storing en bedrag vullen zich vanzelf in.</p>
              <div className="nc-knoppen">
                <button type="button" className="nc-btn" onClick={() => camera.current?.click()}><Icon naam="camera" maat={20} /> Foto maken</button>
                <button type="button" className="nc-btn lt" onClick={() => bestand.current?.click()}><Icon naam="upload" maat={20} /> Pdf kiezen</button>
              </div>
              <small className="nc-sleep">Of sleep de pdf hierheen</small>
            </div>
          </section>
          <div className="opties">
            <button type="button" className="nc-kaart nc-form" onClick={() => { window.open(CONFIG.LGAR_FORMULIER, "_blank", "noopener"); setStap("formulier-uit"); }}>
              <span className="nc-ill" aria-hidden="true">
                <span className="nc-venster">
                  <span className="nc-balk"><i /><i /><i /></span>
                  <b>LGAR-formulier</b>
                  <span className="nc-veld"><em /><span className="nc-tik" /></span>
                  <span className="nc-veld"><em /></span>
                  <span className="nc-vinkjes"><i className="aan" /><i className="aan" /><i /></span>
                  <span className="nc-verstuur">Verzenden</span>
                </span>
                <span className="nc-cursor" />
              </span>
              <span className="nc-kt"><b>LGAR-formulier invullen</b><span>Open het Microsoft-formulier, vul het in en lees daarna de pdf in.</span><em>Formulier openen <Icon naam="pijl" maat={16} /></em></span>
            </button>
            <button type="button" className="nc-kaart nc-zelf" onClick={() => { setBron(null); setStart(leegClaim()); setStap("zelf"); }}>
              <span className="nc-ill" aria-hidden="true">
                <span className="nc-blok">
                  <span className="nc-ring"><i /><i /><i /><i /></span>
                  <span className="nc-regel r1"><small>Type</small><i /></span>
                  <span className="nc-regel r2"><small>Storing</small><i /></span>
                  <span className="nc-regel r3"><small>Bedrag</small><i /></span>
                </span>
                <span className="nc-pen" />
              </span>
              <span className="nc-kt"><b>Zelf invullen</b><span>Typ de gegevens over. Vaste bedragen worden automatisch ingevuld.</span><em>Begin met typen <Icon naam="pijl" maat={16} /></em></span>
            </button>
          </div>
          {stap === "formulier-uit" && (
            <div className="melding melding-turk" role="status">
              <Icon naam="formulier" />
              <div><b>Formulier ingevuld en verstuurd?</b><span>Download de pdf uit de bevestiging en lees hem hier in. Dan staat de claim meteen in het register.</span>
                <div className="melding-acties">
                  <button type="button" className="knop knop-rood" onClick={() => bestand.current?.click()}><Icon naam="upload" maat={18} /> Pdf inlezen</button>
                  <button type="button" className="knop knop-zacht" onClick={() => setStap("zelf")}>Zelf overnemen</button>
                </div>
              </div>
            </div>
          )}
          <input ref={bestand} type="file" accept=".pdf,.txt,application/pdf,text/plain,image/*" hidden onChange={(e) => { void leesIn(e.target.files?.[0]); e.target.value = ""; }} />
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void leesIn(e.target.files?.[0]); e.target.value = ""; }} />
          <div className={`sleepvak${sleep ? " sleepvak-aan" : ""}`} aria-hidden="true"><Icon naam="upload" maat={28} /><span>Laat los om in te lezen</span></div>
        </>
      )}

      {stap === "inlezen" && (
        <div className="inlezen" role="status" aria-live="polite">
          <div className="scan-bon" aria-hidden="true">
            {voorbeeld?.url ? <img src={voorbeeld.url} alt="" /> : (
              <div className="scan-papier"><b>LGAR · Garantiebon</b><i /><i /><i /><i /><i /><i /></div>
            )}
            <span className="scan-lijn" />
          </div>
          <b>LGAR wordt gelezen…</b>
          <span>{voortgang.stap}{voortgang.deel != null && voortgang.deel > 0 ? ` · ${Math.round(voortgang.deel * 100)}%` : ""}</span>
          {voortgang.deel != null && <div className="inlezen-balk"><i style={{ width: `${Math.round(voortgang.deel * 100)}%` }} /></div>}
          <small className="t-zacht">Een foto herkennen duurt 5 tot 20 seconden.</small>
        </div>
      )}

      {stap === "controle" && bron && (
        <>
          <h1 className="nieuw-titel">Klopt dit?<br /><span>Dan ben je klaar.</span></h1>
          {auto == null && geenAuto && <div className="auto-opslaan auto-niet" role="status"><Icon naam="waarschuwing" maat={20} /><span className="auto-t"><small>{geenAuto}</small></span></div>}
          {auto != null && (
            <div className="auto-opslaan" role="status">
              <span className="auto-ring" style={{ ["--p" as string]: `${(auto / 4) * 100}%` }}><b>{auto}</b></span>
              <span className="auto-t"><b>LGAR wordt automatisch toegevoegd</b><small>Over {auto} {auto === 1 ? "seconde" : "seconden"} staat de claim met de bon in het register.</small></span>
              <button type="button" className="knop knop-zacht knop-klein" onClick={() => setAuto(null)}>Eerst controleren</button>
            </div>
          )}
          <section className="scan-kaart" aria-label="Herkende velden">
            <div className="scan-kaart-kop">
              <b>Nieuwe claim</b>
              <span>{bron.herkend.size} {bron.herkend.size === 1 ? "veld" : "velden"} herkend in {bron.tijd.toFixed(1).replace(".", ",")} s</span>
            </div>
            <div className="scan-velden">
              {SCAN_VELDEN.map((k, i) => {
                const ok = bron.herkend.has(k) && !!start[k];
                const waarde = k === "aankoop" ? datum(String(start[k] ?? "")) || String(start[k] ?? "") : String(start[k] ?? "");
                return (
                  <div key={k} className={`scan-veld${ok ? " ok" : ""}`} style={{ animationDelay: `${i * 110}ms` }}>
                    <small>{VELD_LABEL[k]}{ok ? <em> · herkend</em> : <em className="mis"> · niet gevonden</em>}</small>
                    <span>{ok ? <Typ tekst={waarde} na={200 + i * 110} /> : "Vul hieronder in"}</span>
                  </div>
                );
              })}
            </div>
            <div className="scan-bron"><Icon naam="document" maat={15} /> {bron.naam} · {bron.ocr ? "gescand" : "gelezen"}</div>
          </section>
          <p className="hint">{bron.ocr ? "Herkende tekst uit een foto kan kleine fouten bevatten — controleer vooral de nummers." : "Controleer en vul aan wat ontbreekt."} Herkende velden zijn groen gemarkeerd.</p>
          <div className="bon-kies">
            <input ref={bonKies} type="file" accept=".pdf,application/pdf,image/*" hidden onChange={(e) => { setBon(e.target.files?.[0] || null); e.target.value = ""; }} />
            <Icon naam="document" maat={18} />
            {bon ? <span><b>Bon wordt opgeslagen bij deze claim</b><small>{bon.name || "Foto van de bon"}</small></span> : <span><b>Bon toevoegen</b><small>Pdf of foto — iedereen kan hem daarna bij de claim inzien</small></span>}
            <button type="button" className="knop knop-zacht knop-klein" onClick={() => bonKies.current?.click()}>{bon ? "Andere bon" : "Kiezen"}</button>
            {bon && <button type="button" className="knop-link" onClick={() => setBon(null)}>Weghalen</button>}
          </div>
          <div ref={formRef} onFocusCapture={() => setAuto(null)}><ClaimForm key={start.id} start={start} herkend={bron.herkend} knop="Claim vastleggen" bezig={bezig} onBewaar={opslaan} onAnnuleer={() => { setAuto(null); setStap("kies"); }} /></div>
        </>
      )}

      {stap === "zelf" && (
        <>
          <h1 className="nieuw-titel">Zelf invullen.<br /><span>Alleen type en maand zijn verplicht.</span></h1>
          <div className="bon-kies">
            <input ref={bonKies} type="file" accept=".pdf,application/pdf,image/*" hidden onChange={(e) => { setBon(e.target.files?.[0] || null); e.target.value = ""; }} />
            <Icon naam="document" maat={18} />
            {bon ? <span><b>Bon wordt opgeslagen bij deze claim</b><small>{bon.name || "Foto van de bon"}</small></span> : <span><b>Bon toevoegen</b><small>Pdf of foto — iedereen kan hem daarna bij de claim inzien</small></span>}
            <button type="button" className="knop knop-zacht knop-klein" onClick={() => bonKies.current?.click()}>{bon ? "Andere bon" : "Kiezen"}</button>
            {bon && <button type="button" className="knop-link" onClick={() => setBon(null)}>Weghalen</button>}
          </div>
          <ClaimForm key={start.id} start={start} knop="Claim vastleggen" bezig={bezig} onBewaar={opslaan} onAnnuleer={() => setStap("kies")} />
        </>
      )}
    </div>
  );
}
