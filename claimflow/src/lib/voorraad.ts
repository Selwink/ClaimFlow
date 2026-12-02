/** Stock settings from the Medux export "Mijn voorraadinstellingen" (CSV). Kept on this device only. */
export interface VoorraadArtikel {
  nr: string; omschrijving: string; leverancier: string;
  min: number; max: number; kritiek: number;
  status: "Nieuw" | "Hergebruikt" | "Gereviseerd" | string;
  leverbaar: boolean; gewijzigd: string; door: string; locatie: string;
}
export interface Voorraad { artikelen: VoorraadArtikel[]; bestand: string; ingelezen: string }

const SLEUTEL = "claimflow-voorraad";
const STATUS: Record<string, string> = { new: "Nieuw", recycled: "Hergebruikt", refurbished: "Gereviseerd" };

/** Splits CSV text into rows, honouring quotes ("a, b" stays one field) and doubled quotes. */
function csvRegels(tekst: string): string[][] {
  const rijen: string[][] = []; let rij: string[] = []; let veld = ""; let inQ = false;
  const t = tekst.replace(/^﻿/, "");
  const sep = (t.split("\n")[0].match(/;/g) || []).length > (t.split("\n")[0].match(/,/g) || []).length ? ";" : ",";
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (inQ) { if (ch === '"') { if (t[i + 1] === '"') { veld += '"'; i++; } else inQ = false; } else veld += ch; continue; }
    if (ch === '"') inQ = true;
    else if (ch === sep) { rij.push(veld); veld = ""; }
    else if (ch === "\n") { rij.push(veld); rijen.push(rij); rij = []; veld = ""; }
    else if (ch !== "\r") veld += ch;
  }
  if (veld || rij.length) { rij.push(veld); rijen.push(rij); }
  return rijen.filter((r) => r.some((v) => v.trim()));
}

/** Reads the Medux CSV. Column names are matched loosely so a slightly different export still works. */
export function leesVoorraad(tekst: string): VoorraadArtikel[] {
  const [kop, ...rest] = csvRegels(tekst);
  if (!kop) return [];
  const k = (re: RegExp) => kop.findIndex((h) => re.test(h.trim()));
  const i = { nr: k(/^artikel\s*soort|^artikel\s*n/i), om: k(/beschrijving|omschrijving/i), lev: k(/^leverancier/i), min: k(/^min/i), max: k(/^max/i), kr: k(/kritiek/i),
    st: k(/kwaliteit|status/i), lb: k(/leverbaar/i), gw: k(/laatst\s*gewijzigd$/i), door: k(/gewijzigd\s*door/i), loc: k(/locatie/i) };
  if (i.nr < 0 || i.om < 0) throw new Error("kolommen");
  const getal = (v?: string) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
  return rest.map((r) => ({
    nr: (r[i.nr] || "").trim(), omschrijving: (r[i.om] || "").replace(/\s+/g, " ").trim(), leverancier: (r[i.lev] || "").trim() || "Onbekend",
    min: getal(r[i.min]), max: getal(r[i.max]), kritiek: getal(r[i.kr]),
    status: STATUS[(r[i.st] || "").trim().toLowerCase()] || (r[i.st] || "").trim() || "Nieuw",
    leverbaar: !/^n/i.test((r[i.lb] || "JA").trim()), gewijzigd: (r[i.gw] || "").trim(), door: (r[i.door] || "").trim(), locatie: (r[i.loc] || "").trim(),
  })).filter((a) => a.nr || a.omschrijving);
}

export function laadVoorraad(): Voorraad | null {
  try { const v = JSON.parse(localStorage.getItem(SLEUTEL) || "null"); return v && Array.isArray(v.artikelen) ? v : null; } catch { return null; }
}
export function bewaarVoorraad(v: Voorraad | null) {
  try { if (v) localStorage.setItem(SLEUTEL, JSON.stringify(v)); else localStorage.removeItem(SLEUTEL); } catch { /* no storage */ }
}

/** Usage per article from the Medux export "Bekijk voorraadmutaties". Only the summary is kept, not the raw rows. */
export interface Verbruik { nr: string; omschrijving: string; leverancier: string; uit12: number; keer12: number; uitTotaal: number; maanden: number; laatst: string; prijs: number }
export interface Mutaties { artikelen: Verbruik[]; bestand: string; ingelezen: string; van: string; tot: string; regels: number }
const MUT = "claimflow-mutaties";

export function leesMutaties(tekst: string): Omit<Mutaties, "bestand" | "ingelezen"> {
  const [kop, ...rest] = csvRegels(tekst);
  const k = (re: RegExp) => kop.findIndex((h) => re.test(h.trim()));
  const i = { nr: k(/^artikel\s*soort|^artikel\s*n/i), om: k(/beschrijving|omschrijving/i), lev: k(/leverancier\s*naam/i), type: k(/wijziging\s*type/i),
    vs: k(/^verschil/i), prijs: k(/bruto/i), t: k(/plaatsgevonden/i), corr: k(/^correctie/i) };
  if (i.nr < 0 || i.type < 0 || i.vs < 0 || i.t < 0) throw new Error("kolommen");
  const uit = rest.filter((r) => (r[i.type] || "").trim().toUpperCase() === "UIT" && (r[i.corr] || "0").trim() !== "1")
    .map((r) => ({ r, n: Math.abs(Number((r[i.vs] || "0").replace(",", "."))), t: (r[i.t] || "").slice(0, 10) }))
    .filter((x) => x.n > 0 && x.n < 10000 && /^\d{4}-\d{2}-\d{2}$/.test(x.t)); // typo entries (hundreds of millions) are left out
  const datums = rest.map((r) => (r[i.t] || "").slice(0, 10)).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  const van = datums[0] || "", tot = datums[datums.length - 1] || "";
  const grens = new Date(`${tot}T12:00:00`); grens.setFullYear(grens.getFullYear() - 1);
  const g = grens.toISOString().slice(0, 10);
  const m = new Map<string, Verbruik & { eerst: string }>();
  for (const { r, n, t } of uit) {
    const nr = (r[i.nr] || "").trim(); if (!nr) continue;
    const a = m.get(nr) || { nr, omschrijving: (r[i.om] || "").replace(/\s+/g, " ").trim(), leverancier: (r[i.lev] || "").trim(), uit12: 0, keer12: 0, uitTotaal: 0, maanden: 0, laatst: t, eerst: t, prijs: 0 };
    a.uitTotaal += n; if (t > g) { a.uit12 += n; a.keer12++; }
    if (t >= a.laatst) { a.laatst = t; a.prijs = Number((r[i.prijs] || "0").replace(",", ".")) || a.prijs; }
    if (t < a.eerst) a.eerst = t;
    m.set(nr, a);
  }
  const maandenTussen = (a: string, b: string) => Math.max(1, (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7)) + 1);
  const artikelen = [...m.values()].map(({ eerst, ...a }) => ({ ...a, maanden: maandenTussen(eerst, tot) })).sort((a, b) => b.uit12 - a.uit12 || b.uitTotaal - a.uitTotaal);
  return { artikelen, van, tot, regels: rest.length };
}
/** Rough usage per month: the last 12 months, or the whole period when the article is newer than that. */
export const perMaand = (a: Verbruik) => (a.maanden >= 12 ? a.uit12 / 12 : a.uitTotaal / a.maanden);
export function laadMutaties(): Mutaties | null { try { const v = JSON.parse(localStorage.getItem(MUT) || "null"); return v && Array.isArray(v.artikelen) ? v : null; } catch { return null; } }
export function bewaarMutaties(v: Mutaties | null) { try { if (v) localStorage.setItem(MUT, JSON.stringify(v)); else localStorage.removeItem(MUT); } catch { /* no storage */ } }
