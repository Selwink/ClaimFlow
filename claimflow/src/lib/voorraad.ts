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
