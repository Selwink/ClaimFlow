import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { aanmelden, herstelWachtwoord, login } from "../lib/api";
import { useStore } from "../state/Store";
import { Icon } from "../components/Icon";
import { LogoMerk } from "../components/LogoMerk";
import { BASIS } from "../lib/config";
import { type IconNaam } from "../components/Icon";
import { IllBon, IllGrafiek, IllKlok, IllStoel, IllVink, IllZoek } from "../components/HomeIll";

type Stand = "inloggen" | "aanmelden" | "herstel";
const MIN = 8;
const KNOP: Record<Stand, string> = { inloggen: "Inloggen", aanmelden: "Account maken", herstel: "Wachtwoord opslaan" };

/** Rough strength hint for a new password; the server only enforces the minimum length. */
function sterkte(pw: string): { score: number; tekst: string } {
  if (!pw) return { score: 0, tekst: "" };
  let s = pw.length >= MIN ? 1 : 0;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return { score: s, tekst: pw.length < MIN ? `Nog ${MIN - pw.length} tekens` : ["Zwak", "Redelijk", "Goed", "Sterk", "Sterk"][s] };
}

function LoginFormulier({ uitleg }: { uitleg: () => void }) {
  const { naInloggen } = useStore();
  const [stand, setStand] = useState<Stand>("inloggen");
  const [naam, setNaam] = useState("");
  const [pw, setPw] = useState("");
  const [code, setCode] = useState("");
  const [zien, setZien] = useState(false);
  const [fout, setFout] = useState("");
  const [bezig, setBezig] = useState(false);
  const [hoofdletters, setHoofdletters] = useState(false);
  const [schud, setSchud] = useState(0);
  const [wachtOp, setWachtOp] = useState("");
  const pwVeld = useRef<HTMLInputElement>(null);
  const nieuwWachtwoord = stand !== "inloggen";
  const st = sterkte(pw);

  const wissel = (s: Stand) => { setStand(s); setFout(""); setPw(""); setCode(""); setZien(false); };
  const mis = (tekst: string) => { setFout(tekst); setSchud((n) => n + 1); };

  const verstuur = async (e: FormEvent) => {
    e.preventDefault();
    if (naam.trim().length < 2) { mis("Vul je naam in."); return; }
    if (nieuwWachtwoord && !pw) { mis("Vul je wachtwoord in."); pwVeld.current?.focus(); return; }
    if (nieuwWachtwoord && pw.length < MIN) { mis(`Kies een wachtwoord van minstens ${MIN} tekens.`); pwVeld.current?.focus(); return; }
    if (!code) { mis("Vul de vestigingscode in."); return; }
    setBezig(true);
    try {
      const r = stand === "inloggen" ? await login(naam.trim(), code) : stand === "aanmelden" ? await aanmelden(naam.trim(), pw, code) : await herstelWachtwoord(naam.trim(), code, pw);
      if ("wacht" in r) { setBezig(false); setWachtOp(r.naam); setPw(""); setCode(""); return; }

      naInloggen(r);
    } catch (err) {
      setBezig(false);
      const m = err instanceof Error ? err.message : "";
      if (stand === "inloggen") setPw("");
      mis(m && !/^Fout \d/.test(m) && !/fetch|network/i.test(m) ? m : "Geen verbinding met het register. Controleer je internet en probeer het opnieuw.");
    }
  };
  const kijkToetsen = (e: KeyboardEvent<HTMLInputElement>) => setHoofdletters(e.getModifierState?.("CapsLock") ?? false);

  return (
    <main className="lg3">
      <i className="lg3-bol b1" aria-hidden="true" /><i className="lg3-bol b2" aria-hidden="true" /><i className="lg3-bol b3" aria-hidden="true" /><i className="lg3-bol b4" aria-hidden="true" />
      <a className="lg3-terug" href={`${BASIS}site/`} aria-label="Naar de website"><Icon naam="terug" maat={22} /></a>
      <div className="lg3-kolom">
        <div className="lg3-logo lg3-scan" aria-hidden="true"><IllBon /><span className="lg3-merk"><LogoMerk maat={34} /></span></div>
        {wachtOp ? (
          <div className="lg3-kaart" role="status">
            <h1>Account aangemaakt</h1>
            <p className="lg3-sub">Wacht op goedkeuring</p>
            <p className="lg3-uitleg">Bedankt, {wachtOp.split(" ")[0]}. Een beheerder krijgt een melding en moet je account nog goedkeuren. Daarna log je in met je naam en de vestigingscode.</p>
            <button type="button" className="lg3-knop" onClick={() => { setWachtOp(""); wissel("inloggen"); }}><span>Naar inloggen</span><i aria-hidden="true"><Icon naam="pijl" maat={18} /></i></button>
          </div>
        ) : (
          <form className={`lg3-kaart${schud ? " schud" : ""}`} key={`${stand}-${schud}`} onSubmit={verstuur} noValidate>
            <h1>{stand === "aanmelden" ? "Account maken" : stand === "herstel" ? "Nieuw wachtwoord" : "Welkom terug"}</h1>
            <p className="lg3-sub">{stand === "herstel" ? "Kies een nieuw wachtwoord" : "Log in om verder te gaan"}</p>
            {stand === "herstel" && <p className="lg3-uitleg">Dit werkt nadat de beheerder een nieuw wachtwoord voor je heeft toegestaan in Beheer.</p>}
            <label className="lg3-veld">
              <span className="lg3-ic"><Icon naam="persoon" maat={20} /></span>
              <input name="username" value={naam} onChange={(e) => { setNaam(e.target.value); setFout(""); }} autoComplete="username" autoCapitalize="words"
                placeholder={stand === "aanmelden" ? "Voor- en achternaam" : "Je naam"} aria-label="Naam" enterKeyHint="next" maxLength={40} />
            </label>
            {stand !== "inloggen" && (
              <label className="lg3-veld">
                <span className="lg3-ic"><Icon naam="slot" maat={20} /></span>
                <input ref={pwVeld} name="password" type={zien ? "text" : "password"} value={pw} enterKeyHint={nieuwWachtwoord ? "next" : "go"} aria-label={nieuwWachtwoord ? "Kies een wachtwoord" : "Wachtwoord"}
                  placeholder={nieuwWachtwoord ? "Kies een wachtwoord" : "Wachtwoord"}
                  onChange={(e) => { setPw(e.target.value); setFout(""); }} onKeyUp={kijkToetsen} onKeyDown={kijkToetsen}
                  autoComplete={nieuwWachtwoord ? "new-password" : "current-password"} autoCapitalize="off" autoCorrect="off" spellCheck={false}
                  aria-invalid={!!fout} aria-describedby={nieuwWachtwoord ? "pw-sterkte" : hoofdletters ? "pw-caps" : undefined} />
                <button type="button" className="lg3-oog" onClick={() => setZien(!zien)} aria-label={zien ? "Wachtwoord verbergen" : "Wachtwoord tonen"} aria-pressed={zien}>
                  <Icon naam={zien ? "oogDicht" : "oog"} maat={20} />
                </button>
              </label>
            )}
            {nieuwWachtwoord && (
              <span className="lg3-sterkte" id="pw-sterkte" aria-live="polite">
                <span aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} className={pw.length >= MIN && st.score >= n ? `aan s${st.score}` : ""} />)}</span>
                <small>{st.tekst || `Minstens ${MIN} tekens`}</small>
              </span>
            )}
            <label className="lg3-veld">
              <span className="lg3-ic"><Icon naam="slot" maat={20} /></span>
              <input type="password" value={code} onChange={(e) => { setCode(e.target.value); setFout(""); }} autoComplete="off" autoCapitalize="off" autoCorrect="off"
                spellCheck={false} enterKeyHint="go" placeholder="Vestigingscode" aria-label="Vestigingscode" aria-describedby="code-uitleg" />
            </label>
            <div className="lg3-rij">
              <span className="lg3-vink"><i aria-hidden="true"><Icon naam="vink" maat={14} /></i>30 dagen ingelogd</span>
              {stand === "inloggen" ? <span className="lg3-hint" id="code-uitleg">Code? Vraag je werkvoorbereider</span>
                : <button type="button" className="lg3-link" onClick={() => wissel("inloggen")}>Terug naar inloggen</button>}
            </div>
            {hoofdletters && !fout && <p className="lg3-hint" id="pw-caps"><Icon naam="waarschuwing" maat={14} /> Caps Lock staat aan</p>}
            {fout && <p className="lg3-fout" role="alert">{fout}</p>}
            <button className="lg3-knop" disabled={bezig}>
              <span>{bezig ? "Even geduld…" : KNOP[stand]}</span>
              <i aria-hidden="true">{bezig ? <span className="mini-spinner" /> : <Icon naam="pijl" maat={18} />}</i>
            </button>
            <div className="lg3-of"><span>Nog geen account?</span></div>
            <p className="lg3-uitleg" style={{ textAlign: "center", margin: 0 }}>Vul je eigen naam en de vestigingscode in, dan maakt de app er een voor je aan.</p>
            <button type="button" className="lg3-link" style={{ justifySelf: "center" }} onClick={uitleg}>Wat kun je met ClaimFlow?</button>
          </form>
        )}
        <p className="lg3-motto">Scan <b>·</b> Claim <b>·</b> Geld terug</p>
      </div>
      <p className="lg3-hoek" aria-hidden="true">Wat kapot<br />gaat, komt<br />terug<i /></p>
    </main>
  );
}

const KAN: Array<{ ic: IconNaam; k: string; t: string; s: string }> = [
  { ic: "camera", k: "#D3261D", t: "Scan de LGAR-bon", s: "Maak een foto of kies de pdf. Leverancier, nummers, storing en bedrag vullen zichzelf in." },
  { ic: "tandwiel", k: "#3E4A66", t: "Alleen het kapotte onderdeel", s: "Je claimt het onderdeel dat stuk is, zoals een kolom, wiel of motor. Niet het hele hulpmiddel." },
  { ic: "vink", k: "#7C5AD6", t: "VAM controleert", s: "VAM beoordeelt de claim en laat weten wat je met het onderdeel mag doen. Die terugkoppeling zie je bij de claim." },
  { ic: "klok", k: "#E8A91C", t: "Termijn bewaakt", s: "Elke claim heeft 42 dagen. Je ziet hoeveel dagen er nog zijn en krijgt een seintje om bij VAM na te vragen." },
  { ic: "zoek", k: "#3FB2C6", t: "Alles snel terugvinden", s: "Zoek op frame-, inkoop- of voorzieningnummer, of richt je camera op de sticker van het hulpmiddel." },
  { ic: "grafiek", k: "#1E9A5A", t: "Zie wat het oplevert", s: "Hoeveel je per maand en per leverancier terugkrijgt, en wat de leverancier zelf oppakt (uitbesteed)." },
];

const TEK = [IllBon, IllStoel, IllVink, IllKlok, IllZoek, IllGrafiek];
const KLR = ["bor", "pet", "onx", "bor", "pet", "gld"];

/** What you can do with ClaimFlow — shown before the login form, once per browser session. */
function Uitleg({ verder }: { verder: () => void }) {
  return (
    <main className="lg3 uit">
      <i className="lg3-bol b1" aria-hidden="true" /><i className="lg3-bol b2" aria-hidden="true" /><i className="lg3-bol b3" aria-hidden="true" /><i className="lg3-bol b4" aria-hidden="true" />
      <a className="lg3-terug" href={`${BASIS}site/`} aria-label="Naar de website"><Icon naam="terug" maat={22} /></a>
      <button type="button" className="uit-snel" onClick={verder}>Inloggen <Icon naam="pijl" maat={16} /></button>
      <div className="uit-kolom">
        <header className="uit-kop">
          <div className="uit-logo" aria-hidden="true"><LogoMerk maat={54} /></div>
          <p className="uit-ey">ClaimFlow · Medipoint Meppel</p>
          <h1>Garantieclaims zonder papierwerk</h1>
          <p className="uit-lead">Van kapot onderdeel tot geld terug van de leverancier. Dit kun je met de app:</p>
        </header>
        <ol className="uit-reis" aria-label="Zo werkt het">
          {[["Scan", "de bon"], ["Claim", "het kapotte onderdeel"], ["VAM", "controleert en koppelt terug"], ["Geld terug", "binnen de termijn"]].map(([a, b], i) => (
            <li key={a}><i>{i + 1}</i><b>{a}</b><small>{b}</small></li>
          ))}
        </ol>
        <ul className="uit-raster">
          {KAN.map((x, i) => (
            <li key={x.t} className={`uk-${KLR[i]}`} style={{ ["--k" as string]: x.k, ["--i" as string]: i }}>
              <span className="uit-tek">{TEK[i] ? (() => { const T = TEK[i]; return <T />; })() : <Icon naam={x.ic} maat={22} />}</span>
              <b>{x.t}</b>
              <p>{x.s}</p>
            </li>
          ))}
        </ul>
        <div className="uit-voet">
          <button type="button" className="lg3-knop" onClick={verder}><span>Inloggen</span><i aria-hidden="true"><Icon naam="pijl" maat={18} /></i></button>
          <p>Nog geen account? Op de volgende pagina maak je er een met je naam en de vestigingscode.</p>
        </div>
      </div>
    </main>
  );
}

/** Before login: first the explanation page (once per browser session), then the form. */
export function Login() {
  const SLEUTEL = "claimflow-uitleg";
  const [formulier, setFormulier] = useState(() => { try { return sessionStorage.getItem(SLEUTEL) === "gezien"; } catch { return false; } });
  const naarFormulier = () => { try { sessionStorage.setItem(SLEUTEL, "gezien"); } catch { /* geen opslag */ } setFormulier(true); window.scrollTo(0, 0); };
  return formulier ? <LoginFormulier uitleg={() => { setFormulier(false); window.scrollTo(0, 0); }} /> : <Uitleg verder={naarFormulier} />;
}
