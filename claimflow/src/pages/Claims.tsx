import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { Claim, Status } from "../lib/types";
import { useStore } from "../state/Store";
import { isOpen, overTermijn, som, statusVan } from "../lib/claims";
import { dezeMaand, euroKort, isPeriode, meervoud, periodKort, periodLabel } from "../lib/format";
import { download, naarCsv } from "../lib/export";
import { ClaimKaarten, ClaimTabel, sorteer, type Sortering, type SorteerVeld } from "../components/ClaimLijst";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop } from "../components/ui";
import { useBreed } from "../lib/useBreed";
import { ClaimPaneel } from "../components/ClaimPaneel";
import { wachtOpVam } from "../lib/vam";
import { werkbak } from "../lib/werkbak";
import { titelVan } from "../lib/claims";

const TABS = [
  { id: "alle", label: "Alle" },
  { id: "aandacht", label: "Aandacht" },
  { id: "open", label: "Open" },
  { id: "vam", label: "Wacht op VAM" },
  { id: "gehonoreerd", label: "Gehonoreerd" },
  { id: "afgewezen", label: "Afgewezen" },
] as const;
type Tab = (typeof TABS)[number]["id"];
type Groep = "geen" | "maand" | "leverancier";

const SORT_CHIPS: Array<{ veld: SorteerVeld; label: string }> = [
  { veld: "dagen", label: "Dagen open" }, { veld: "bedrag", label: "Bedrag" }, { veld: "titel", label: "Naam" }, { veld: "leverancier", label: "Leverancier" },
];

export function Claims() {
  const { actief, prullenbak, inst, magBewerken, zetStatus, naarPrullenbak, naam } = useStore();
  const [params, setParams] = useSearchParams();
  const tab = (TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "alle") as Tab;
  const periode = params.get("periode") || "";
  const lev = params.get("lev") || "";
  const doorMij = params.get("door") === "mij";
  const [zoek, setZoek] = useState(() => params.get("zoek") || "");
  const [sortering, setSortering] = useState<Sortering>({ veld: "dagen", omhoog: false });
  const [groep, setGroep] = useState<Groep>("geen");
  const [gekozen, setGekozen] = useState<Set<string>>(new Set());
  const [kiesModus, setKiesModus] = useState(false);
  const breed = useBreed();
  const [paneel, setPaneel] = useState<string | null>(null);
  const stopKiezen = () => { setGekozen(new Set()); setKiesModus(false); };
  const [filtersOpen, setFiltersOpen] = useState(false);

  const zetParam = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v); else p.delete(k);
    setParams(p, { replace: true });
    setGekozen(new Set());
  };

  const flowTaak = useMemo(() => {
    const t = werkbak(actief, inst.dagen).filter((x) => x.bak !== "wacht")[0];
    const vam = actief.filter(wachtOpVam);
    if (t) {
      const n = titelVan(t.claim);
      const tekst = t.reden === "termijn" ? `${n} staat over de termijn: vraag informatie op bij VAM`
        : t.reden === "indienen" ? `${n} is klaar om in te dienen bij ${t.claim.leverancier || "de leverancier"}`
        : t.reden === "inkoop" ? `Vul het inkoopnummer van ${n} aan`
        : `${n}: ${t.tekst.toLowerCase()}`;
      return { id: t.claim.id, tekst };
    }
    if (vam.length) return { id: vam[0].id, tekst: `${vam.length} ${vam.length === 1 ? "claim wacht" : "claims wachten"} op VAM. Leg het besluit vast zodra VAM antwoordt.` };
    return null;
  }, [actief, inst.dagen]);
  const actieveFilters = (periode ? 1 : 0) + (lev ? 1 : 0) + (groep !== "geen" ? 1 : 0) + (sortering.veld !== "dagen" ? 1 : 0);
  const wisFilters = () => { const p = new URLSearchParams(params); p.delete("periode"); p.delete("lev"); setParams(p, { replace: true }); setGroep("geen"); setSortering({ veld: "dagen", omhoog: false }); };
  const periodes = useMemo(() => [...new Set(actief.map((c) => c.periode).filter(isPeriode))].sort().reverse() as string[], [actief]);
  const leveranciers = useMemo(() => [...new Set(actief.map((c) => c.leverancier || "").filter(Boolean))].sort(), [actief]);

  const basis = useMemo(() => {
    const q = zoek.trim().toLowerCase();
    return actief.filter((c) => {
      if (periode && c.periode !== periode) return false;
      if (lev && (c.leverancier || "") !== lev) return false;
      if (doorMij && !(c.notities || []).some((n) => (n.w || "").trim().toLowerCase() === (naam || "").trim().toLowerCase() && /^Claim (aangemaakt|vastgelegd)/.test(n.t))) return false;
      if (!q) return true;
      return [c.type, c.onderdeel, c.leverancier, c.inkoopnummer, c.voorziening, c.frame, c.nummer, c.storing, c.bijzonderheden]
        .some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [actief, zoek, periode, lev, doorMij, naam]);

  const inTab = (c: Claim, t: Tab) => t === "alle" ? true : t === "aandacht" ? overTermijn(c, inst.dagen) || (isOpen(c) && !c.inkoopnummer && !c.uitbesteed)
    : t === "open" ? isOpen(c) : t === "vam" ? wachtOpVam(c) : statusVan(c) === t;
  const tellers = TABS.map((t) => { const l = basis.filter((c) => inTab(c, t.id)); return { ...t, n: l.length, bedrag: som(l) }; });
  const lijst = sorteer(basis.filter((c) => inTab(c, tab)), sortering);

  const groepen: Array<{ kop: string; claims: Claim[] }> = groep === "geen" ? [{ kop: "", claims: lijst }] : (() => {
    const m = new Map<string, Claim[]>();
    for (const c of lijst) {
      const k = groep === "maand" ? c.periode || "" : c.leverancier || "Zonder leverancier";
      m.set(k, [...(m.get(k) || []), c]);
    }
    return [...m.entries()].sort(([a], [b]) => (groep === "maand" ? b.localeCompare(a) : a.localeCompare(b)))
      .map(([k, claims]) => ({ kop: groep === "maand" ? periodLabel(k) : k, claims }));
  })();

  const wissel = (id: string) => setGekozen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const alles = (aan: boolean) => setGekozen(aan ? new Set(lijst.map((c) => c.id)) : new Set());
  const ids = [...gekozen];
  const bulk = async (naar: Status) => { await zetStatus(ids, naar); stopKiezen(); };

  return (
    <div className="pagina">
      <PaginaKop boven={`${meervoud(actief.length, "claim", "claims")} · ${euroKort(som(actief))}`} titel="Claims">
        <button type="button" className="knop knop-zacht" aria-label="Exporteren als CSV" onClick={() => download(`garantieclaims-${dezeMaand()}.csv`, naarCsv(lijst), "text/csv;charset=utf-8")}>
          <Icon naam="download" maat={18} /> <span className="alleen-desktop">Exporteren</span>
        </button>
        {magBewerken && <Link to="/nieuw" className="knop knop-rood alleen-desktop"><Icon naam="plus" maat={18} /> Nieuwe claim</Link>}
      </PaginaKop>

      {flowTaak && (
        <div className="cl-flow">
          <span className="cl-orb" aria-hidden="true" />
          <span className="cl-flow-t"><small>Flow stelt voor</small><b>{flowTaak.tekst}</b></span>
          <Link to={`/claims/${flowTaak.id}`} className="cl-flow-k">Bekijk</Link>
        </div>
      )}

      <div className="cl-zoek">
        <label className="cl-zoekveld"><Icon naam="zoek" maat={18} />
          <input type="search" value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoek op naam, leverancier of nummer" aria-label="Zoeken" />
        </label>
        <button type="button" className={`cl-filterknop${filtersOpen ? " open" : ""}`} aria-expanded={filtersOpen} aria-controls="cl-filters" onClick={() => setFiltersOpen((o) => !o)}>
          <Icon naam="filter" maat={18} /><span>Filters</span>{actieveFilters > 0 && <em>{actieveFilters}</em>}
        </button>
      </div>

      <div className="cl-status" role="tablist" aria-label="Status">
        {tellers.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={`cl-tab cl-tab-${t.id}`} onClick={() => zetParam("tab", t.id === "alle" ? "" : t.id)}>
            <span>{t.label}</span><b>{t.n}</b>
          </button>
        ))}
      </div>

      {filtersOpen && (
        <div className="cl-filters" id="cl-filters">
          <div className="cl-f-rij"><span className="cl-f-lab">Maand</span>
            <div className="chiprij" role="group" aria-label="Maand">
              <button type="button" className="pil" aria-pressed={!periode} onClick={() => zetParam("periode", "")}>Alle</button>
              {periodes.slice(0, 8).map((p) => (
                <button key={p} type="button" className="pil" aria-pressed={periode === p} onClick={() => zetParam("periode", periode === p ? "" : p)}>{periodKort(p)}</button>
              ))}
            </div>
          </div>
          <div className="cl-f-rij"><span className="cl-f-lab">Leverancier</span>
            <select value={lev} onChange={(e) => zetParam("lev", e.target.value)} aria-label="Leverancier" className="pil pil-select">
              <option value="">Alle leveranciers</option>
              {leveranciers.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div className="cl-f-rij"><span className="cl-f-lab">Sorteren</span>
            <div className="chiprij" role="group" aria-label="Sorteren">
              {SORT_CHIPS.map((x) => (
                <button key={x.veld} type="button" className="pil" aria-pressed={sortering.veld === x.veld}
                  onClick={() => setSortering({ veld: x.veld, omhoog: sortering.veld === x.veld ? !sortering.omhoog : x.veld === "titel" || x.veld === "leverancier" })}>
                  {x.label}{sortering.veld === x.veld && (sortering.omhoog ? " ↑" : " ↓")}
                </button>
              ))}
            </div>
          </div>
          <div className="cl-f-rij"><span className="cl-f-lab">Weergave</span>
            <div className="segment segment-klein" role="radiogroup" aria-label="Groeperen">
              {([["geen", "Lijst"], ["maand", "Per maand"], ["leverancier", "Per leverancier"]] as const).map(([g, l]) => (
                <button key={g} type="button" role="radio" aria-checked={groep === g} onClick={() => setGroep(g)}>{l}</button>
              ))}
            </div>
          </div>
          <div className="cl-f-voet">
            {magBewerken && !breed && <button type="button" className="pil" aria-pressed={kiesModus} onClick={() => (kiesModus ? stopKiezen() : setKiesModus(true))}>{kiesModus ? "Klaar met selecteren" : "Meerdere selecteren"}</button>}
            {actieveFilters > 0 && <button type="button" className="cl-wis" onClick={wisFilters}>Filters wissen</button>}
          </div>
        </div>
      )}

      <div className="cl-uitkomst">
        <span><b>{meervoud(lijst.length, "claim", "claims")}</b> · {euroKort(som(lijst))}</span>
        {!filtersOpen && <span className="cl-actief">
          {doorMij && <button type="button" onClick={() => zetParam("door", "")}>Door mij ✕</button>}
          {periode && <button type="button" onClick={() => zetParam("periode", "")}>{periodKort(periode)} ✕</button>}
          {lev && <button type="button" onClick={() => zetParam("lev", "")}>{lev} ✕</button>}
          {groep !== "geen" && <button type="button" onClick={() => setGroep("geen")}>{groep === "maand" ? "Per maand" : "Per leverancier"} ✕</button>}
          <small>{SORT_CHIPS.find((x) => x.veld === sortering.veld)?.label.toLowerCase()} {sortering.omhoog ? "↑" : "↓"}</small>
        </span>}
      </div>

      {lijst.length === 0 ? (
        <Leeg titel="Geen claims gevonden" tekst={zoek ? `Niets gevonden voor “${zoek}”.` : "Pas de filters aan of voeg een claim toe."}>
          {magBewerken && <Link to="/nieuw" className="knop knop-rood"><Icon naam="plus" maat={18} /> Nieuwe claim</Link>}
        </Leeg>
      ) : groepen.map((g) => (
        <section key={g.kop || "alles"} className="claimgroep">
          {g.kop && <h2 className="groepkop"><span>{g.kop}</span><span className="mono">{g.claims.length} · {euroKort(som(g.claims))}</span></h2>}
          {breed ? (
            <ClaimTabel claims={g.claims} termijn={inst.dagen} sortering={sortering} setSortering={setSortering} open={setPaneel} actiefId={paneel}
              geselecteerd={magBewerken ? gekozen : undefined} wissel={magBewerken ? wissel : undefined} alles={alles} />
          ) : (
            <ClaimKaarten claims={g.claims} termijn={inst.dagen} geselecteerd={gekozen} wissel={magBewerken ? wissel : undefined} kiesModus={kiesModus} />
          )}
        </section>
      ))}
      {breed && <ClaimPaneel id={paneel} sluit={() => setPaneel(null)} />}
      {prullenbak.length > 0 && <Link to="/prullenbak" className="meer-link"><Icon naam="prullenbak" maat={16} /> Prullenbak ({prullenbak.length})</Link>}

      {gekozen.size > 0 && (
        <div className="bulkbalk" role="region" aria-label="Selectie">
          <b>{gekozen.size} gekozen</b>
          <button type="button" onClick={() => bulk("ingediend")}>Ingediend</button>
          <button type="button" onClick={() => bulk("gehonoreerd")}>Gehonoreerd</button>
          <button type="button" onClick={() => bulk("afgewezen")}>Afgewezen</button>
          <button type="button" className="bulk-rood" onClick={async () => { await naarPrullenbak(ids); stopKiezen(); }} aria-label="Naar prullenbak"><Icon naam="prullenbak" maat={18} /></button>
          <button type="button" className="bulk-sluit" onClick={stopKiezen} aria-label="Selectie wissen"><Icon naam="kruis" maat={18} /></button>
        </div>
      )}
    </div>
  );
}
