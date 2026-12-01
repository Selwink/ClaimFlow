import type { Claim, LgarMelding, Notitie } from "./types";

// any label of the mail, to know where a value ends
const LABEL = /^(rma|fact\w*|pakb\w*|aan\w*koop|or\w{2,8}\s*(nummer|repar)|voorzien\w*|product\w*|type|frame\w*|omschrijving|a\w{0,2}\.?\s*nr)\b/i;

// an article row: code with a digit, quantity, description ("VE-71011E4171 1 530866 Vela Tango 700EB")
const ARTIKEL = /^([A-Z]{1,4}-?[A-Z0-9.-]*\d[A-Z0-9.-]{2,})\s+(\d{1,3})\s+(.{3,})$/i;

/** Reads the supplier's LGAR confirmation mail (pasted text, or text from a photo or pdf). */
export function leesMelding(tekst: string): LgarMelding {
  const regels = tekst.replace(/\r/g, "").split("\n").map((r) => r.replace(/[|_]+/g, " ").replace(/\s+/g, " ").trim()).filter(Boolean);
  const waarde = (re: RegExp) => {
    for (let i = 0; i < regels.length; i++) {
      const m = regels[i].match(re);
      if (!m) continue;
      const w = (m[1] || "").replace(/^[:=\s-]+/, "").trim();
      if (w) return w;
      // pdf text can put the value on the line below its label
      const volgend = regels[i + 1];
      return volgend && !LABEL.test(volgend) ? volgend : undefined;
    }
    return undefined;
  };
  const m: LgarMelding = {
    categorie: waarde(/^rma\s*-?\s*storings?\s*cat\w*\s*[:=]?\s*(.*)$/i),
    factuur: waarde(/^fact\w*\.?\s*\/?\s*pakb\w*\.?(?:\s*leveran\w*)?\s*[:=]?\s*(.*)$/i) || waarde(/^(?:factuur|pakbon)\s*(?:nr\.?|nummer)?(?:\s*leverancier)?\s*[:=]?\s*(.*)$/i),
    aankoop: waarde(/^aan\w*koop\s*datum\s*[:=]?\s*(.*)$/i),
    order: waarde(/^or\w{2,8}(?:\s*nummer)?\s*repar\w*\s*[:=]?\s*(.*)$/i) || waarde(/^order\s*nummer\s*[:=]?\s*(.*)$/i),
    voorziening: waarde(/^voorzien\w*\s*nummer\s*[:=]?\s*(.*)$/i),
    product: waarde(/^product\s*cat\w*\s*[:=]?\s*(.*)$/i),
    type: waarde(/^type\s*[:=]?\s*(.+)$/i),
    frame: waarde(/^frame\s*nummer\s*[:=]?\s*(.*)$/i),
  };
  // the description sits on the line(s) under its heading, up to the article table
  const st = regels.findIndex((r) => /^omschrijving\s*storing/i.test(r));
  if (st >= 0) {
    const zelfde = regels[st].replace(/^omschrijving\s*storing\s*[:=]?\s*/i, "");
    const onder: string[] = zelfde ? [zelfde] : [];
    for (const r of regels.slice(st + 1, st + 4)) { if (/^a\w{0,2}\.?\s*nr/i.test(r) || ARTIKEL.test(r) || !/[a-z]{3}/i.test(r)) break; onder.push(r); }
    if (onder.length) m.storing = onder.join(" ");
  }
  // article lines: "VE-71011E4171 1 530866 Vela Tango 700EB"
  const kop = regels.findIndex((r) => /^a\w{0,2}\.?\s*nr/i.test(r));
  const vanaf = kop >= 0 ? kop + 1 : st >= 0 ? st + 1 : -1;
  if (vanaf >= 0) {
    m.artikelen = regels.slice(vanaf, vanaf + 8).map((r) => r.match(ARTIKEL)).filter(Boolean)
      .map((x) => ({ nr: x![1], aantal: x![2], omschrijving: x![3] }));
    if (!m.artikelen.length) delete m.artikelen;
  }
  for (const k of ["aankoop", "order", "voorziening", "frame", "factuur"] as const) if (m[k]) m[k] = m[k]!.split(" ")[0].toUpperCase();
  if (m.categorie) m.categorie = m.categorie.replace(/^(\d+)\s*-\s*/, "$1 - ");
  // OCR reads a zero next to digits as the letter O ("7OOEB" is "700EB")
  if (m.type) { let t = m.type, oud = ""; while (t !== oud) { oud = t; t = t.replace(/(\d)O/g, "$10").replace(/O(\d)/g, "0$1"); } m.type = t; }
  (Object.keys(m) as Array<keyof LgarMelding>).forEach((k) => { if (m[k] === undefined || m[k] === "") delete m[k]; });
  return m;
}

export const aantalVelden = (m: LgarMelding) => Object.entries(m).filter(([k, v]) => (k === "artikelen" ? (v as unknown[]).length : v)).length;

/** The latest LGAR confirmation stored with a claim. */
export function meldingVan(c: Claim): { n: Notitie; m: LgarMelding } | null {
  const n = [...(c.notities || [])].reverse().find((x) => x.soort === "lgar" && x.lgar);
  return n ? { n, m: n.lgar! } : null;
}

/** Does the mail belong to this claim? Frame or provision number must match when both are known. */
export function pastBij(c: Claim, m: LgarMelding): boolean | null {
  const schoon = (s?: string) => (s || "").replace(/\D/g, "");
  const checks = [[c.frame, m.frame], [c.voorziening, m.voorziening]].filter(([a, b]) => schoon(a) && schoon(b));
  if (!checks.length) return null;
  return checks.every(([a, b]) => schoon(a) === schoon(b));
}

/** Which numbers in the mail differ from the claim, to show the user what to check. */
export function verschillen(c: Claim, m: LgarMelding): string[] {
  const schoon = (s?: string) => (s || "").replace(/\D/g, "");
  const uit: string[] = [];
  if (schoon(c.frame) && schoon(m.frame) && schoon(c.frame) !== schoon(m.frame)) uit.push(`Framenummer: mail ${m.frame}, claim ${c.frame}`);
  if (schoon(c.voorziening) && schoon(m.voorziening) && schoon(c.voorziening) !== schoon(m.voorziening)) uit.push(`Voorzieningnummer: mail ${m.voorziening}, claim ${c.voorziening}`);
  return uit;
}
