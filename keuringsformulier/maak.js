// Keuringsformulier bedden: same points as the paper form, laid out cleaner (tick boxes instead of circling ja/nee/nvt).
const fs = require("fs");
const { ImageRun, Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ShadingType, VerticalAlign, HeightRule } = require("docx");
const ROOD = "AE2535", INK = "1A1A1A", GRIJS = "6B6E7A", LIJN = "C9CCD3", LICHT = "F7F1F1";
const W = 10466;
const NIETS = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const dun = { style: BorderStyle.SINGLE, size: 4, color: LIJN };
const rood = { style: BorderStyle.SINGLE, size: 10, color: ROOD };
const stip = { style: BorderStyle.DOTTED, size: 6, color: "9A9DA6" };
const B = (o = {}) => ({ top: NIETS, bottom: NIETS, left: NIETS, right: NIETS, ...o });
const t = (text, o = {}) => new TextRun({ text, font: "Arial", size: 17, color: INK, ...o });
const p = (runs, o = {}) => new Paragraph({ children: Array.isArray(runs) ? runs : [runs], ...o });
const cel = (breedte, kids, o = {}) => new TableCell({ width: { size: breedte, type: WidthType.DXA }, borders: B(o.borders), shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: "auto" } : undefined,
  columnSpan: o.span, verticalAlign: o.va || VerticalAlign.CENTER, margins: { top: o.mt ?? 30, bottom: o.mb ?? 30, left: o.ml ?? 100, right: 80 }, children: kids });
const rij = (cellen, h) => new TableRow({ children: cellen, cantSplit: true, height: h ? { value: h, rule: HeightRule.ATLEAST } : undefined });
const vak = "☐";
const midden = (txt, o) => p([t(txt, o)], { alignment: AlignmentType.CENTER });

// ---------- header ----------
const logo = fs.readFileSync(__dirname + "/../claimflow/public/werkplaats/medipoint-logo.png");
const header = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [6466, 4000], rows: [rij([
  cel(6466, [p([t("Keuring bedden", { size: 40, bold: true, color: "FFFFFF" })]), p([t("Visueel · functioneel · technisch · NEN 3140", { size: 19, color: "FFFFFF" })])], { fill: ROOD, ml: 280, mt: 160, mb: 160 }),
  cel(4000, [p([new ImageRun({ type: "png", data: logo, transformation: { width: 180, height: 43 } })], { alignment: AlignmentType.CENTER })], { borders: { top: rood, bottom: rood, right: rood } }),
])] });

// ---------- details: boxed fields, label inside ----------
const VB = 2616.5;
const vakVeld = (label, groep, span = 1, waarde, hoog = 170) => cel(2616 * span, [p([t(groep ? `${groep} \u00B7 ` : "", { size: 13, bold: true, color: ROOD, characterSpacing: 10 }), t(label.toUpperCase(), { size: 13, bold: true, color: GRIJS, characterSpacing: 10 })]), waarde ? p([t(waarde, { size: 20, bold: true })], { spacing: { before: 30 } }) : new Paragraph({ children: [], spacing: { before: hoog } })],
  { borders: { top: dun, bottom: dun, left: dun, right: dun }, va: VerticalAlign.TOP, mt: 50, ml: 110, span: span > 1 ? span : undefined });
// keurmeester: each name in its own little box, so circling or ticking one is easy
const naamKaart = (naam) => new TableCell({ width: { size: 1500, type: WidthType.DXA }, borders: { top: rood, bottom: rood, left: rood, right: rood }, verticalAlign: VerticalAlign.CENTER,
  shading: { type: ShadingType.CLEAR, fill: LICHT, color: "auto" }, margins: { top: 50, bottom: 50, left: 60, right: 60 },
  children: [p([t(naam, { size: 21, bold: true, color: ROOD })], { alignment: AlignmentType.CENTER })] });
const tussen = () => new TableCell({ width: { size: 170, type: WidthType.DXA }, borders: B(), children: [p([])] });
const keurmeesterVak = () => cel(5232, [
  p([t("KEURMEESTER", { size: 13, bold: true, color: GRIJS, characterSpacing: 10 }), t("  \u00B7  omcirkel je naam", { size: 13, color: GRIJS, italics: true })], { spacing: { after: 70 } }),
  new Table({ width: { size: 4840, type: WidthType.DXA }, columnWidths: [1500, 170, 1500, 170, 1500], rows: [rij([naamKaart("Mick"), tussen(), naamKaart("Peter"), tussen(), naamKaart("Victor")], 380)] }),
  p([], { spacing: { after: 40 } }),
], { span: 2, borders: { top: dun, bottom: dun, left: dun, right: dun }, va: VerticalAlign.TOP, mt: 50, ml: 110 });
const gegevens = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [2616, 2617, 2617, 2616], rows: [
  rij([vakVeld("Opdrachtgever", "", 1, "Medipoint"), vakVeld("Locatie", "", 1, "Meppel"), vakVeld("Afdeling", "", 1, "Werkplaats"), vakVeld("Voorzieningnummer")]),
  rij([vakVeld("Merk bed", "", 2, undefined, 300), vakVeld("Serienummer", "", 1, undefined, 300), vakVeld("Bouwjaar", "", 1, undefined, 300)]),
  rij([keurmeesterVak(), vakVeld("Wentelingen", "Controller"), vakVeld("Belasting", "Controller")]),
] });
const sectieKop = (nr, tekst) => p([t(` ${nr} `, { size: 17, bold: true, color: "FFFFFF", shading: { type: ShadingType.CLEAR, fill: ROOD, color: "auto" } }), t(`  ${tekst}`, { size: 19, bold: true })], { spacing: { before: 60, after: 70 } });

// ---------- check sections, two side by side ----------
const L = 3233, C = 620, GAP = 200; // per side: label + 3 tick columns
const KOL = [L, C, C, C, GAP, L, C, C, C];
const ZIJ = L + 3 * C;
function zijde(item, kop, zebra) {
  if (!item) return [cel(L, [p([])]), cel(C, [p([])]), cel(C, [p([])]), cel(C, [p([])])];
  const onder = { bottom: dun };
  if (kop) return [cel(L, [p([t(item, { bold: true, color: ROOD, size: 19 })])], { fill: LICHT, mt: 70, mb: 70 }), ...["Ja", "Nee", "Nvt"].map((x) => cel(C, [midden(x, { size: 14, bold: true, color: GRIJS })], { fill: LICHT, ml: 0 }))];
  const [label, soort] = item;
  if (soort === "") return [cel(ZIJ, [p([])], { span: 4 })];
  if (soort === "opm") return [cel(ZIJ, [p([t("Opmerking", { bold: true, size: 16 })])], { span: 4, va: VerticalAlign.TOP, borders: onder, mt: 50 })];
  if (soort === "cm") return [cel(L, [p([t(label)])], { borders: onder }), cel(3 * C, [p([t(".............. cm", { color: GRIJS })], { alignment: AlignmentType.RIGHT })], { span: 3, borders: onder })];
  const n = soort === "jn" ? 2 : 3, f = zebra ? "FAFAFB" : undefined;
  return [cel(L, [p([t(label)])], { borders: onder, fill: f }), ...[0, 1, 2].map((i) => cel(C, [midden(i < n ? vak : "", { size: 20 })], { borders: onder, ml: 0, fill: f }))];
}
function paar(kopL, rijenL, kopR, rijenR) {
  const n = Math.max(rijenL.length, rijenR.length);
  const hoog = (r) => (r && r[1] === "opm" ? 540 : 290);
  const rows = [rij([...zijde(kopL, true), cel(GAP, [p([])]), ...zijde(kopR, true)])];
  for (let i = 0; i < n; i++) rows.push(rij([...zijde(rijenL[i], false, i % 2), cel(GAP, [p([])]), ...zijde(rijenR[i], false, i % 2)], Math.max(hoog(rijenL[i]), hoog(rijenR[i]))));
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: KOL, rows });
}
const J = (l) => [l, "jnn"];
const ruimte = (n = 160) => new Paragraph({ children: [], spacing: { before: n } });

const blok1 = paar("2  Visuele inspectie", [...["Houtwerk", "Framewerk", "Borging", "Stootranden / wielen", "Trapdoppen", "Lattenbodem", "Bevestiging matras", "Borging draaipunt"].map(J), ["", "opm"]],
  "3  Functionele controle", [...["Verrijdbaarheid", "Remmen", "Richting houders", "Functies bed", "Papegaai"].map(J), ["Lengte bed", "cm"], ["Breedte bed", "cm"], ["Hoogte laagste stand bed", "cm"], ["", "opm"]]);
const blok2 = paar("4  Bedhekken", [...["Functietest", "Vergrendeling", "Scherpe delen of beschadigingen", "Uitstapbeugels"].map(J), ["", "opm"]],
  "5  Technische controle", [...["Visuele inspectie bekabeling (defecten)", "Bevestigingspunten aan bed", "Stekkerverbindingen", "Hydraulisch"].map(J), ["", "opm"]]);

// ---------- NEN 3140, full width ----------
const NL = W - 3 * C;
const nenRij = (label, inhoud) => rij([cel(NL, [p([t(label)])], { borders: { bottom: dun } }), ...inhoud], 300);
const jn = () => [cel(C, [midden(vak, { size: 20 })], { borders: { bottom: dun }, ml: 0 }), cel(C, [midden(vak, { size: 20 })], { borders: { bottom: dun }, ml: 0 }), cel(C, [p([])], { borders: { bottom: dun } })];
const nen = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [NL, C, C, C], rows: [
  rij([cel(NL, [p([t("6  NEN 3140 keuring", { bold: true, color: ROOD, size: 19 })])], { fill: LICHT, mt: 70, mb: 70 }), ...["Ja", "Nee", ""].map((x) => cel(C, [midden(x, { size: 14, bold: true, color: GRIJS })], { fill: LICHT, ml: 0 }))]),
  nenRij("Beschermingsklasse", [cel(3 * C, [midden(`${vak} Klasse 1   ${vak} Klasse 2`, { size: 16 })], { span: 3, borders: { bottom: dun }, ml: 0 })]),
  nenRij("Visuele controle", jn()),
  nenRij("Beschermingsleiding weerstand (max. 0,3 Ω)", jn()),
  nenRij("Reële lekstroom (grenswaarde 0,5 mA of 1 mA)", jn()),
  rij([cel(NL, [p([t("NEN 3140 goedgekeurd", { bold: true })])], { borders: { bottom: dun } }), ...jn()], 300),
  rij([cel(W, [p([t("Opmerking", { bold: true, size: 16 })])], { span: 4, va: VerticalAlign.TOP, borders: { bottom: dun }, mt: 50 })], 560),
] });

// ---------- final verdict + customer ----------
const EK = [2700, 2533, 200, 2300, 2733];
const eLabel = (x, bold, b = 2300) => cel(b, [p([t(x, { bold, size: bold ? 18 : 17 })])], { ml: 120 });
const lijn = (b) => cel(b, [p([])], { borders: { bottom: stip } });
const kaderL = (kids) => kids, rijE = (l, r, h) => rij([...l, cel(200, [p([])]), ...r], h);
const eind = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: EK, rows: [
  rij([cel(W, [p([t("7  Eindoordeel keurmeester", { bold: true, color: "FFFFFF", size: 19 })])], { span: 5, fill: ROOD, mt: 70, mb: 70, ml: 120 })]),
  rijE([cel(EK[0] + EK[1], [p([t(`${vak}  Ja, goedgekeurd`, { size: 22, bold: true, color: "1E7A46" }), t("        "), t(`${vak}  Nee, afgekeurd`, { size: 22, bold: true, color: ROOD })])], { span: 2, ml: 120, mt: 90, mb: 90, borders: { bottom: dun } })], [eLabel("Datum keuring"), lijn(EK[4])], 420),
  rijE([eLabel("Goedgekeurd tot", false, 2700), lijn(EK[1])], [eLabel("Handtekening keurmeester"), cel(EK[4], [p([])])], 420),
  rijE([eLabel("Keuringssticker aangebracht", false, 2700), cel(EK[1], [p([t(`${vak} Ja     ${vak} Nee`, { size: 18 })])])], [cel(EK[3], [p([])]), lijn(EK[4])], 520),
] });

const doc = new Document({
  styles: { default: { document: { run: { font: "Arial", size: 17 } } } },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 620, bottom: 500, left: 720, right: 720 } } },
    children: [header,
      p([t("Vink per punt Ja, Nee of Nvt aan. Bij Nee: schrijf kort bij Opmerking wat er mis is.", { size: 16, bold: true, color: ROOD })], { spacing: { before: 120, after: 60 } }),
      sectieKop(1, "Gegevens"), gegevens, ruimte(120), blok1, ruimte(110), blok2, ruimte(110), nen, ruimte(110), eind,
      p([t("Medipoint · Keuring bedden · vink per punt Ja, Nee of Nvt aan", { size: 14, color: GRIJS })], { alignment: AlignmentType.CENTER, spacing: { before: 80 } })] }],
});
Packer.toBuffer(doc).then((b) => fs.writeFileSync(__dirname + "/Keuringsformulier-bedden.docx", b));
