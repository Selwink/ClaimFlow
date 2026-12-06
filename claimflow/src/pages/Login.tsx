import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { aanmelden, herstelWachtwoord, login } from "../lib/api";
import { useStore } from "../state/Store";
import { Icon } from "../components/Icon";
import { LogoMerk } from "../components/LogoMerk";
import { BASIS } from "../lib/config";
import "../styles/voorpagina.css";
import "../styles/login3d.css";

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

function LoginFormulier() {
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
      <div className="lg3-kolom lg4">
        <span className="lg5-chip"><i aria-hidden="true" />Medipoint · Garantieclaims</span>
        <h1 className="lg4-titel">{stand === "aanmelden" ? "Account maken." : stand === "herstel" ? "Nieuw wachtwoord." : "Inloggen."}<span>{stand === "herstel" ? "Kies een nieuw wachtwoord" : "Welkom terug bij ClaimFlow"}</span></h1>
        {wachtOp ? (
          <div className="lg3-kaart nc-scan lg4-scan" role="status">
            <h2 className="lg4-kop">Account aangemaakt</h2>
            <p className="lg3-sub">Wacht op goedkeuring</p>
            <p className="lg3-uitleg">Bedankt, {wachtOp.split(" ")[0]}. Een beheerder krijgt een melding en moet je account nog goedkeuren. Daarna log je in met je naam en de vestigingscode.</p>
            <button type="button" className="lg3-knop" onClick={() => { setWachtOp(""); wissel("inloggen"); }}><span>Naar inloggen</span><i aria-hidden="true"><Icon naam="pijl" maat={18} /></i></button>
          </div>
        ) : (
          <form className={`lg3-kaart nc-scan lg4-scan${schud ? " schud" : ""}`} key={`${stand}-${schud}`} onSubmit={verstuur} noValidate>
            <div className="nc-beeld" aria-hidden="true">
              <div className="nc-bon"><b>LGAR · Garantiebon</b><i /><i /><i /><i className="kort" /><span>€ 780,00</span></div>
              <span className="nc-straal" />
              <span className="nc-hoek h1" /><span className="nc-hoek h2" /><span className="nc-hoek h3" /><span className="nc-hoek h4" />
              <span className="lg4-merk"><LogoMerk maat={30} /></span>
            </div>
            <h2 className="lg4-kop">{stand === "inloggen" ? "Log in met je naam" : stand === "aanmelden" ? "Maak je account" : "Nieuw wachtwoord"}</h2>
            <p className="lg3-sub">{stand === "herstel" ? "Dit werkt nadat de beheerder het heeft toegestaan in Beheer." : "Vul je naam en de vestigingscode in."}</p>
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
          </form>
        )}
        <div className="opties lg4-opties">
          <button type="button" className="nc-kaart nc-form" onClick={() => wissel(stand === "aanmelden" ? "inloggen" : "aanmelden")}>
            <span className="nc-ill" aria-hidden="true">
              <span className="nc-venster">
                <span className="nc-balk"><i /><i /><i /></span>
                <b>Nieuw account</b>
                <span className="nc-veld"><em /><span className="nc-tik" /></span>
                <span className="nc-veld"><em /></span>
                <span className="nc-vinkjes"><i className="aan" /><i className="aan" /><i /></span>
                <span className="nc-verstuur">Aanmaken</span>
              </span>
              <span className="nc-cursor" />
            </span>
            <span className="nc-kt"><b>Nog geen account?</b><span>Vul je eigen naam en de vestigingscode in, dan maakt de app er een voor je aan.</span><em>{stand === "aanmelden" ? "Ik heb al een account" : "Account maken"} <Icon naam="pijl" maat={16} /></em></span>
          </button>
          <div className="nc-kaart nc-zelf">
            <span className="nc-ill" aria-hidden="true">
              <span className="nc-blok">
                <span className="nc-ring"><i /><i /><i /><i /></span>
                <span className="nc-regel r1"><small>Naam</small><i /></span>
                <span className="nc-regel r2"><small>Code</small><i /></span>
                <span className="nc-regel r3"><small>Klaar</small><i /></span>
              </span>
              <span className="nc-pen" />
            </span>
            <span className="nc-kt"><b>Code vergeten?</b><span>De vestigingscode krijg je van je werkvoorbereider. Je blijft 30 dagen ingelogd.</span><em>Vraag je werkvoorbereider</em></span>
          </div>
        </div>
      </div>
      <p className="lg3-hoek" aria-hidden="true">Wat kapot<br />gaat, komt<br />terug<i /></p>
    </main>
  );
}

/** Before login: one page with the login form (new account and password reset switch in place). */
export function Login() {
  return <LoginFormulier />;
}
