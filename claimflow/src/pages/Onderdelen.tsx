import { useMemo, useState } from "react";
import type { Claim } from "../lib/types";
import { Link } from "react-router-dom";
import { useStore } from "../state/Store";
import { statusVan, titelVan } from "../lib/claims";
import { euroKort } from "../lib/format";
import { Icon } from "../components/Icon";
import { Leeg, PaginaKop } from "../components/ui";

/** Parts: which parts break most often, for which supplier, and what they cost. A starting point to build on. */
export function Onderdelen() {
  const { actief } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const [zoek, setZoek] = useState("");
  const lijst = useMemo(() => {
    const m = new Map<string, { naam: string; claims: Claim[]; bedrag: number; lev: Map<string, number> }>();
    actief.forEach((c) => {
      const naam = (c.onderdeel || "").trim() || "Onbekend";
      const k = naam.toLowerCase();
      const r = m.get(k) || { naam, claims: [] as Claim[], bedrag: 0, lev: new Map<string, number>() };
      r.claims.push(c); r.bedrag += Number(c.bedrag) || 0;
      if (c.leverancier) r.lev.set(c.leverancier, (r.lev.get(c.leverancier) || 0) + 1);
      m.set(k, r);
    });
    return [...m.values()].sort((a, b) => b.claims.length - a.claims.length || b.bedrag - a.bedrag);
  }, [actief]);
  const z = zoek.trim().toLowerCase();
  const zichtbaar = lijst.filter((o) => !z || o.naam.toLowerCase().includes(z));
  const max = Math.max(1, ...lijst.map((o) => o.claims.length));
  const totaal = lijst.reduce((s, o) => s + o.claims.length, 0);

  return (
    <div className="pagina od">
      <PaginaKop boven={`${lijst.length} onderdelen · ${totaal} claims`} titel="Onderdelen" />
      <section className="od-top">
        {lijst.slice(0, 3).map((o, i) => (
          <div key={o.naam} className={`od-top-k od-k${i}`}>
            <small>{i === 0 ? "Gaat het vaakst kapot" : `Nummer ${i + 1}`}</small>
            <b>{o.naam}</b>
            <span>{o.claims.length} claims · {euroKort(o.bedrag)}</span>
          </div>
        ))}
      </section>
      <label className="od-zoek"><Icon naam="zoek" maat={18} /><input value={zoek} onChange={(e) => setZoek(e.target.value)} placeholder="Zoek onderdeel" aria-label="Zoek onderdeel" /></label>
      {zichtbaar.length === 0 ? <Leeg titel="Geen onderdelen gevonden" tekst="Onderdelen komen uit de claims. Probeer een andere zoekterm." /> : (
        <ul className="od-lijst">
          {zichtbaar.map((o) => {
            const levs = [...o.lev.entries()].sort((a, b) => b[1] - a[1]);
            const isOpen = open === o.naam;
            return (
              <li key={o.naam} className={isOpen ? "open" : ""}>
                <button type="button" className="od-rij" onClick={() => setOpen(isOpen ? null : o.naam)} aria-expanded={isOpen}>
                  <span className="od-naam"><b>{o.naam}</b><small>{levs.slice(0, 2).map(([l]) => l).join(" · ") || "Geen leverancier"}</small></span>
                  <span className="od-balk" aria-hidden="true"><i style={{ width: `${(o.claims.length / max) * 100}%` }} /></span>
                  <span className="od-cijfer"><b>{o.claims.length}×</b><small>{euroKort(o.bedrag)}</small></span>
                  <Icon naam="verder" maat={16} />
                </button>
                {isOpen && (
                  <div className="od-detail">
                    {o.claims.map((c) => (
                      <Link key={c.id} to={`/claims/${c.id}`}><span><b>{titelVan(c)}</b><small>{[c.leverancier, c.frame && `frame ${c.frame}`].filter(Boolean).join(" · ")}</small></span><em className={`od-st od-${statusVan(c)}`}>{statusVan(c)}</em></Link>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
