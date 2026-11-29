import type { Claim } from "./types";
import { isOpen, startDatum, statusVan } from "./claims";

/** What the VAM decided about a claimed part, as recorded in the timeline ("VAM: …"). */
export type VamSoort = "retour" | "vernietigen" | "bewaren" | "info";
export const VAM_TEKST: Record<VamSoort, string> = {
  retour: "VAM: Onderdeel retour sturen",
  vernietigen: "VAM: Onderdeel vernietigen",
  bewaren: "VAM: Onderdeel bewaren",
  info: "VAM: Informatie opgevraagd",
};
export const VAM_KORT: Record<VamSoort, string> = { retour: "Retour sturen", vernietigen: "Mag weg", bewaren: "Bewaren", info: "Info gevraagd" };
export const VAM_KLEUR: Record<VamSoort, string> = { retour: "#E8A91C", vernietigen: "#1E9A5A", bewaren: "#3FB2C6", info: "#7C5AD6" };

const soortVan = (heel: string): VamSoort | null => {
  if (!/^VAM:/i.test(heel)) return null;
  const t = heel.split(" · uit mail")[0]; // only the decision, not the pasted e-mail after it
  if (/retour|terug/i.test(t)) return "retour";
  if (/vernietig|weg\b|afvoer/i.test(t)) return "vernietigen";
  if (/bewaren|bewaar/i.test(t)) return "bewaren";
  if (/informatie|info/i.test(t)) return "info";
  return null;
};

/** The latest VAM entry on a claim, if any. */
export function vamVan(c: Claim): { soort: VamSoort; d: string; tekst: string } | null {
  const n = c.notities || [];
  for (let i = n.length - 1; i >= 0; i--) { const s = soortVan(n[i].t); if (s) return { soort: s, d: n[i].d, tekst: n[i].t }; }
  return null;
}

/** Submitted, still open, own claim without a decision from the VAM yet. */
export function wachtOpVam(c: Claim): boolean {
  if (c.verwijderd || c.uitbesteed || !isOpen(c) || statusVan(c) !== "ingediend") return false;
  const v = vamVan(c);
  return !v || v.soort === "info";
}

/** Reads a pasted VAM e-mail and says what it decided. Negations first ("hoeft niet retour" means it may go). */
export function leesVamMail(tekst: string): VamSoort | null {
  const t = tekst.toLowerCase().replace(/\s+/g, " ");
  if (!t.trim()) return null;
  if (/(niet|geen) (retour|terug|op ?te ?sturen|retourneren)|hoeft niet (retour|terug)|vernietig|weggooien|weg ?gooien|afvoeren|mag weg|mag worden weggegooid|niet (meer )?nodig/.test(t)) return "vernietigen";
  if (/retour|terugsturen|terug sturen|opsturen|op sturen|retourneren|terug te sturen|zenden naar|versturen naar/.test(t)) return "retour";
  if (/bewaren|bewaar|vasthouden|in bezit houden|niet weggooien/.test(t)) return "bewaren";
  if (/meer informatie|aanvullende? (informatie|gegevens)|foto|graag ontvangen wij|kunt u .* sturen|ontbreekt/.test(t)) return "info";
  return null;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const dagenTussen = (a: string, b: string) => Math.round((Date.parse(`${b.slice(0, 10)}T12:00:00`) - Date.parse(`${a.slice(0, 10)}T12:00:00`)) / 864e5);

/** Typical days from submitted to honoured, per supplier (falls back to all suppliers). */
export function doorlooptijden(claims: Claim[]): { per: Map<string, number>; alle: number | null } {
  const lijst: Array<[string, number]> = [];
  for (const c of claims) {
    if (statusVan(c) !== "gehonoreerd") continue;
    const n = c.notities || [];
    const geh = [...n].reverse().find((x) => x.naar === "gehonoreerd")?.d;
    const ing = n.find((x) => x.naar === "ingediend")?.d || startDatum(c);
    if (!geh || !ing) continue;
    const d = dagenTussen(ing, geh);
    if (d >= 0 && d < 365) lijst.push([(c.leverancier || "").trim(), d]);
  }
  const mediaan = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : null; };
  const per = new Map<string, number>();
  const groep = new Map<string, number[]>();
  lijst.forEach(([l, d]) => groep.set(l, [...(groep.get(l) || []), d]));
  groep.forEach((v, k) => { if (v.length >= 2) per.set(k, mediaan(v)!); });
  return { per, alle: lijst.length >= 3 ? mediaan(lijst.map((x) => x[1])) : null };
}

/** When the money is expected for a submitted claim (null when there is too little history). */
export function verwachtBinnen(c: Claim, d: ReturnType<typeof doorlooptijden>): string | null {
  if (statusVan(c) !== "ingediend" || c.uitbesteed) return null;
  const dagen = d.per.get((c.leverancier || "").trim()) ?? d.alle;
  if (dagen == null) return null;
  const ing = (c.notities || []).find((x) => x.naar === "ingediend")?.d || startDatum(c);
  if (!ing) return null;
  const v = new Date(`${ing.slice(0, 10)}T12:00:00`); v.setDate(v.getDate() + dagen);
  const nu = new Date(); if (v < nu) v.setTime(nu.getTime() + 3 * 864e5);
  return iso(v);
}
export const korteDatum = (s: string) => new Date(`${s}T12:00:00`).toLocaleDateString("nl-NL", { day: "numeric", month: "short" }).replace(".", "");
