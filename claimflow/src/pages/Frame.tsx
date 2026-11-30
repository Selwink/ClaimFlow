import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Claim, Notitie } from "../lib/types";
import { useStore } from "../state/Store";
import { statusVan, titelVan } from "../lib/claims";
import { datum, euroKort } from "../lib/format";
import { STATUS_LABEL } from "../lib/types";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop } from "../components/ui";
import { LevAvatar } from "./Leveranciers";

const schoon = (s?: string) => (s || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Everything that ever happened on one frame number: every claim (also from the bin) and every note, newest first. */
export function Frame() {
  const { nr = "" } = useParams();
  const nav = useNavigate();
  const { actief, prullenbak } = useStore();
  const [invoer, setInvoer] = useState(nr);
  const zoek = schoon(nr);

  const alle = useMemo(() => [...actief, ...prullenbak], [actief, prullenbak]);
  const claims = useMemo<Claim[]>(() => zoek.length < 3 ? [] : alle.filter((c) => schoon(c.frame).includes(zoek))
    .sort((a, b) => (b.datum || b.periode || "").localeCompare(a.datum || a.periode || "")), [alle, zoek]);
  const tijdlijn = useMemo(() => claims.flatMap((c) => (c.notities || []).map((n: Notitie) => ({ c, n })))
    .sort((a, b) => (b.n.d || "").localeCompare(a.n.d || "")), [claims]);
  const frames = useMemo(() => [...new Set(claims.map((c) => (c.frame || "").trim()).filter(Boolean))], [claims]);
  const totaal = claims.reduce((s, c) => s + (Number(c.bedrag) || 0), 0);
  // frame numbers that occur more than once: handy to spot repeat failures
  const vaker = useMemo(() => {
    const m = new Map<string, number>();
    alle.forEach((c) => { const f = (c.frame || "").trim(); if (f) m.set(f, (m.get(f) || 0) + 1); });
    return [...m.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [alle]);

  const zoekNu = (e?: React.FormEvent) => { e?.preventDefault(); const v = invoer.trim(); nav(v ? `/frame/${encodeURIComponent(v)}` : "/frame", { replace: true }); };

  return (
    <div className="pagina fr">
      <PaginaKop boven="Alles op één hulpmiddel" titel="Framenummer" />
      <form className="fr-zoek" onSubmit={zoekNu}>
        <label className="cl-zoekveld"><Icon naam="zoek" maat={18} />
          <input value={invoer} onChange={(e) => setInvoer(e.target.value)} placeholder="Typ een framenummer, bijv. 554990" inputMode="text" autoFocus aria-label="Framenummer" />
        </label>
        <button type="submit" className="fr-knop">Zoeken</button>
      </form>

      {!zoek && (
        <section className="kaart fr-tip">
          <h2 className="sectiekop">Vaker geclaimd</h2>
          {vaker.length ? <div className="fr-vaker">{vaker.map(([f, n]) => <Link key={f} to={`/frame/${encodeURIComponent(f)}`}><b className="mono">{f}</b><em>{n}×</em></Link>)}</div>
            : <p className="t-zacht">Nog geen framenummer dat vaker dan één keer voorkomt.</p>}
        </section>
      )}

      {zoek && zoek.length < 3 && <p className="t-zacht">Typ minstens 3 tekens.</p>}

      {zoek.length >= 3 && (claims.length === 0 ? <Leeg titel="Niets gevonden" tekst={`Geen claim met framenummer “${nr}”.`} /> : (
        <>
          <section className="fr-kop">
            <div><small>Framenummer</small><b className="mono">{frames.join(" · ")}</b></div>
            <div><small>Claims</small><b>{claims.length}</b></div>
            <div><small>Totaal</small><b>{euroKort(totaal)}</b></div>
            <div><small>Meldingen</small><b>{tijdlijn.length}</b></div>
          </section>

          <section className="kaart">
            <h2 className="sectiekop">Claims op dit frame</h2>
            <div className="fr-claims">
              {claims.map((c) => (
                <Link key={c.id} to={`/claims/${c.id}`} className="fr-claim">
                  <LevAvatar naam={c.leverancier || "—"} />
                  <span className="fr-ct"><b>{titelVan(c)}</b><small>{[c.leverancier, c.onderdeel, c.datum ? datum(c.datum) : c.periode].filter(Boolean).join(" · ")}</small>{c.storing && <small className="fr-storing">{c.storing}</small>}</span>
                  <span className="fr-cr"><b>{euroKort(c.bedrag)}</b><em className={`fr-st st-${statusVan(c)}`}>{c.verwijderd ? "Prullenbak" : c.uitbesteed ? "Uitbesteed" : STATUS_LABEL[statusVan(c)]}</em></span>
                </Link>
              ))}
            </div>
          </section>

          <section className="kaart">
            <h2 className="sectiekop">Alle meldingen</h2>
            {tijdlijn.length === 0 ? <p className="t-zacht">Nog geen meldingen op deze claims.</p> : (
              <ol className="fr-tl">
                {tijdlijn.map(({ c, n }, i) => (
                  <li key={i}><span className="fr-d">{n.d ? datum(n.d.slice(0, 10)) : "—"}</span><i className={n.soort === "status" ? `st-${n.naar}` : /^VAM/.test(n.t) ? "vam" : ""} />
                    <span><b>{n.t}</b><Link to={`/claims/${c.id}`}>{titelVan(c)}</Link>{n.w ? <small> · {n.w}</small> : null}</span></li>
                ))}
              </ol>
            )}
          </section>
        </>
      ))}
    </div>
  );
}
