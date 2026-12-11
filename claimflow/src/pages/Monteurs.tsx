import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Claim } from "../lib/types";
import { STATUS_LABEL } from "../lib/types";
import { useStore } from "../state/Store";
import { isOpen, som, statusVan, titelVan } from "../lib/claims";
import { datum, euro, euroKort } from "../lib/format";
import { PaginaKop } from "../components/ui";

const maandVan = (c: Claim) => (c.periode && /^\d{4}-\d{2}$/.test(c.periode) ? c.periode : (c.datum || "").slice(0, 7));
const MND = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
type Kant = "binnen" | "buiten";
const NAAM: Record<Kant, string> = { binnen: "Binnenmonteur", buiten: "Buitenmonteur" };

function top(lijst: Claim[], sleutel: (c: Claim) => string, n = 5) {
  const m = new Map<string, { n: number; bedrag: number }>();
  for (const c of lijst) { const k = sleutel(c).trim() || "Onbekend"; const o = m.get(k) || { n: 0, bedrag: 0 }; o.n++; o.bedrag += Number(c.bedrag) || 0; m.set(k, o); }
  return [...m.entries()].map(([naam, v]) => ({ naam, ...v })).sort((a, b) => b.bedrag - a.bedrag || b.n - a.n).slice(0, n);
}

function cijfers(lijst: Claim[]) {
  const geh = lijst.filter((c) => statusVan(c) === "gehonoreerd"), afg = lijst.filter((c) => statusVan(c) === "afgewezen"), open = lijst.filter(isOpen);
  const beslist = geh.length + afg.length;
  return { lijst, totaal: som(lijst), geh, afg, open, terug: som(geh), slaag: beslist ? Math.round((geh.length / beslist) * 100) : null, gem: lijst.length ? som(lijst) / lijst.length : 0 };
}

/** Compares what the in-house (binnen) and field (buiten) mechanic claim: totals, outcome, per month, suppliers and parts. */
export function Monteurs() {
  const { actief } = useStore();
  const eigen = useMemo(() => actief.filter((c) => !c.uitbesteed), [actief]);
  const jaren = useMemo(() => [...new Set(eigen.map((c) => maandVan(c).slice(0, 4)).filter((j) => /^\d{4}$/.test(j)))].sort().reverse(), [eigen]);
  const [jaar, setJaar] = useState<string>(() => String(new Date().getFullYear()));
  const inJaar = useMemo(() => eigen.filter((c) => jaar === "alle" || maandVan(c).startsWith(jaar)), [eigen, jaar]);
  const k = useMemo(() => ({ binnen: cijfers(inJaar.filter((c) => c.locatie !== "buiten")), buiten: cijfers(inJaar.filter((c) => c.locatie === "buiten")) }), [inJaar]);
  const samen = k.binnen.totaal + k.buiten.totaal;
  const deelBinnen = samen ? Math.round((k.binnen.totaal / samen) * 100) : 50;

  const maanden = useMemo(() => {
    if (jaar === "alle") return [];
    return MND.map((m, i) => {
      const p = `${jaar}-${String(i + 1).padStart(2, "0")}`;
      return { m, binnen: som(k.binnen.lijst.filter((c) => maandVan(c) === p)), buiten: som(k.buiten.lijst.filter((c) => maandVan(c) === p)) };
    });
  }, [jaar, k]);
  const hoogste = Math.max(1, ...maanden.flatMap((x) => [x.binnen, x.buiten]));

  return (
    <div className="pagina mt">
      <PaginaKop boven="Overzicht" titel="Binnen & buiten" />
      <p className="mt-uitleg">Wat de binnenmonteur en de buitenmonteur claimen, naast elkaar. Uitbestede claims tellen niet mee.</p>

      <div className="mt-jaren" role="tablist" aria-label="Jaar">
        {[...new Set([String(new Date().getFullYear()), ...jaren])].sort().reverse().map((j) => (
          <button key={j} type="button" role="tab" aria-selected={jaar === j} className={jaar === j ? "aan" : ""} onClick={() => setJaar(j)}>{j}</button>
        ))}
        <button type="button" role="tab" aria-selected={jaar === "alle"} className={jaar === "alle" ? "aan" : ""} onClick={() => setJaar("alle")}>Alle jaren</button>
      </div>

      <section className="kaart mt-verdeling" aria-label="Verdeling">
        <div className="mt-verd-kop"><span><i className="mt-stip mt-binnen" />Binnen <b>{euro(k.binnen.totaal)}</b></span><span>Buiten <b>{euro(k.buiten.totaal)}</b><i className="mt-stip mt-buiten" /></span></div>
        <div className="mt-deel" role="img" aria-label={`Binnen ${deelBinnen}%, buiten ${100 - deelBinnen}%`}>
          <i className="mt-binnen" style={{ width: `${samen ? deelBinnen : 50}%` }}>{samen ? `${deelBinnen}%` : ""}</i>
          <i className="mt-buiten" style={{ width: `${samen ? 100 - deelBinnen : 50}%` }}>{samen ? `${100 - deelBinnen}%` : ""}</i>
        </div>
        <small>Samen {euro(samen)} geclaimd in {inJaar.length} claims{jaar === "alle" ? "" : ` in ${jaar}`}</small>
      </section>

      <div className="mt-twee">
        {(["binnen", "buiten"] as Kant[]).map((kant) => {
          const c = k[kant];
          return (
            <section key={kant} className={`kaart mt-kant mt-kant-${kant}`} aria-label={NAAM[kant]}>
              <div className="mt-kant-kop"><span className={`mt-ic mt-${kant}`}>{kant === "binnen" ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" fill="currentColor" /><circle cx="7" cy="17.5" r="2" fill="#fff" stroke="currentColor" strokeWidth="1.6" /><circle cx="17" cy="17.5" r="2" fill="#fff" stroke="currentColor" strokeWidth="1.6" /></svg>}</span><h2>{NAAM[kant]}</h2></div>
              <div className="mt-groot"><b>{euro(c.totaal)}</b><span>{c.lijst.length} {c.lijst.length === 1 ? "claim" : "claims"} · gem. {euroKort(c.gem)}</span></div>
              <dl className="mt-stats">
                <div><dt>Teruggehaald</dt><dd>{euro(c.terug)}<small>{c.geh.length} gehonoreerd</small></dd></div>
                <div><dt>Nog open</dt><dd>{euro(som(c.open))}<small>{c.open.length} {c.open.length === 1 ? "claim" : "claims"}</small></dd></div>
                <div><dt>Afgewezen</dt><dd>{c.afg.length}<small>{euro(som(c.afg))}</small></dd></div>
                <div><dt>Slagingskans</dt><dd>{c.slaag == null ? "—" : `${c.slaag}%`}<small>van de afgehandelde</small></dd></div>
              </dl>

              <h3>Meeste bij leverancier</h3>
              {top(c.lijst, (x) => x.leverancier || "").length ? (
                <ol className="mt-top">{top(c.lijst, (x) => x.leverancier || "").map((t) => <li key={t.naam}><span>{t.naam}</span><small>{t.n}×</small><b>{euroKort(t.bedrag)}</b></li>)}</ol>
              ) : <p className="mt-leeg">Nog geen claims.</p>}

              <h3>Meest geclaimde onderdelen</h3>
              {top(c.lijst, (x) => x.onderdeel || x.type || "").length ? (
                <ol className="mt-top">{top(c.lijst, (x) => x.onderdeel || x.type || "").map((t) => <li key={t.naam}><span>{t.naam}</span><small>{t.n}×</small><b>{euroKort(t.bedrag)}</b></li>)}</ol>
              ) : <p className="mt-leeg">Nog geen claims.</p>}

              <h3>Laatste claims</h3>
              {c.lijst.length ? (
                <ul className="mt-laatst">
                  {[...c.lijst].sort((a, b) => (b.datum || maandVan(b)).localeCompare(a.datum || maandVan(a))).slice(0, 5).map((x) => (
                    <li key={x.id}><Link to={`/claims/${x.id}`}><span><b>{titelVan(x)}</b><small>{x.leverancier || "—"} · {x.datum ? datum(x.datum) : maandVan(x)}</small></span><span className={`mt-pil mt-pil-${statusVan(x)}`}>{STATUS_LABEL[statusVan(x)]}</span><b className="mt-bedrag">{euroKort(Number(x.bedrag) || 0)}</b></Link></li>
                  ))}
                </ul>
              ) : <p className="mt-leeg">Nog geen claims.</p>}
            </section>
          );
        })}
      </div>

      {jaar !== "alle" && (
        <section className="kaart mt-maanden" aria-label="Per maand">
          <div className="mt-maanden-kop"><h2>Per maand in {jaar}</h2><span><i className="mt-stip mt-binnen" />Binnen <i className="mt-stip mt-buiten" />Buiten</span></div>
          <div className="mt-grafiek">
            {maanden.map((x) => (
              <div key={x.m} className="mt-mnd" title={`${x.m}: binnen ${euro(x.binnen)}, buiten ${euro(x.buiten)}`}>
                <div className="mt-staven"><i className="mt-binnen" style={{ height: `${(x.binnen / hoogste) * 100}%` }} /><i className="mt-buiten" style={{ height: `${(x.buiten / hoogste) * 100}%` }} /></div>
                <small>{x.m}</small>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
