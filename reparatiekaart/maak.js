// Reparatiekaart t.b.v. technische dienst: same categories and check points as the old card, with tick boxes for the usual faults.
const fs = require("fs");
const { ImageRun, Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ShadingType, VerticalAlign, HeightRule, VerticalMergeType } = require("docx");
const ROOD = "AE2535", INK = "1A1A1A", GRIJS = "6B6E7A", LIJN = "D3D5DB", LICHT = "F7F1F1";
const W = 10906; // A4 minus 0.5in margins
const NIETS = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const dun = { style: BorderStyle.SINGLE, size: 4, color: LIJN };
const rood = { style: BorderStyle.SINGLE, size: 10, color: ROOD };
const B = (o = {}) => ({ top: NIETS, bottom: NIETS, left: NIETS, right: NIETS, ...o });
const t = (text, o = {}) => new TextRun({ text, font: "Arial", size: 15, color: INK, ...o });
const p = (runs, o = {}) => new Paragraph({ children: Array.isArray(runs) ? runs : [runs], ...o });
const cel = (b, kids, o = {}) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: B(o.borders), columnSpan: o.span, verticalMerge: o.vm,
  shading: o.fill ? { type: ShadingType.CLEAR, fill: o.fill, color: "auto" } : undefined, verticalAlign: VerticalAlign.CENTER,
  margins: { top: o.mt ?? 10, bottom: o.mb ?? 10, left: o.ml ?? 90, right: 60 }, children: kids });
const rij = (cellen, h) => new TableRow({ children: cellen, cantSplit: true, height: h ? { value: h, rule: HeightRule.ATLEAST } : undefined });
const VAK = "☐";

// ---------- header ----------
const logo = fs.readFileSync(__dirname + "/../claimflow/public/werkplaats/medipoint-logo.png");
const header = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [7106, 3800], rows: [rij([
  cel(7106, [p([t("Reparatiekaart", { size: 36, bold: true, color: "FFFFFF" })]), p([t("t.b.v. technische dienst", { size: 18, color: "FFFFFF" })])], { fill: ROOD, ml: 260, mt: 120, mb: 120 }),
  cel(3800, [p([new ImageRun({ type: "png", data: logo, transformation: { width: 170, height: 41 } })], { alignment: AlignmentType.CENTER })], { borders: { top: rood, bottom: rood, right: rood } }),
])] });
const kopVeld = (label, b) => cel(b, [p([t(label.toUpperCase(), { size: 12, bold: true, color: GRIJS, characterSpacing: 10 })]), new Paragraph({ children: [], spacing: { before: 140 } })],
  { borders: { top: dun, bottom: dun, left: dun, right: dun }, mt: 40, ml: 100 });
const velden = new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: [3000, 2636, 2635, 2635], rows: [rij([kopVeld("Voorzieningnummer", 3000), kopVeld("Datum", 2636), kopVeld("Monteur", 2635), kopVeld("Klaar ✓", 2635)])] });

// ---------- product blocks ----------
const KOL = [1250, 520, 2800, 3236, 3100];
const PLAATJE = { Rolstoel: "rolstoel", Rollator: "rollator", Bed: "bed", "Douche(toilet)stoel": "douchestoel", Bedleestafel: "bedleestafel", Lift: "lift", Tilband: "tilband", Trippelstoel: "trippelstoel", "Overige artikelen": "overig" };
const opties = (lijst) => lijst.flatMap((x, i) => [t(`${VAK} `, { size: 17 }), t(x + (i < lijst.length - 1 ? "      " : ""))]);
function blok(naam, punten) {
  const beeld = fs.readFileSync(`${__dirname}/plaatjes/${PLAATJE[naam]}.png`);
  const maat = punten.length >= 4 ? 58 : punten.length >= 3 ? 40 : 18;
  const rows = [rij([
    cel(KOL[0] + KOL[1] + KOL[2], [p([t(naam, { size: 18, bold: true, color: "FFFFFF" })])], { span: 3, fill: ROOD, mt: 30, mb: 30, ml: 120 }),
    cel(KOL[3], [p([t("Opmerking / aanvulling", { size: 13, bold: true, color: "FFFFFF" })])], { fill: ROOD }),
    cel(KOL[4], [p([t("Algemene staat:  ", { size: 13, bold: true, color: "FFFFFF" }), ...["Goed", "Matig", "Slecht"].flatMap((x) => [t(`${VAK} `, { size: 16, color: "FFFFFF" }), t(`${x}   `, { size: 14, color: "FFFFFF" })])], { alignment: AlignmentType.RIGHT })], { fill: ROOD }),
  ])];
  punten.forEach(([punt, opts], i) => {
    const f = i % 2 ? "FAFAFB" : undefined, onder = { bottom: dun };
    const vrij = !opts || !opts.length;
    const icoon = i === 0
      ? cel(KOL[0], [p([new ImageRun({ type: "png", data: beeld, transformation: { width: maat, height: maat } })], { alignment: AlignmentType.CENTER })], { vm: VerticalMergeType.RESTART, borders: { right: dun } })
      : cel(KOL[0], [p([])], { vm: VerticalMergeType.CONTINUE, borders: { right: dun } });
    rows.push(rij([
      icoon,
      cel(KOL[1], [p([t(VAK, { size: 18 })], { alignment: AlignmentType.CENTER })], { borders: onder, fill: f, ml: 0 }),
      cel(KOL[2], [p([t(punt)])], { borders: onder, fill: f }),
      cel(KOL[3] + KOL[4], [p(vrij ? [t("")] : opties(opts))], { borders: onder, fill: f, span: 2 }),
    ], 240));
  });
  return new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: KOL, rows });
}
const OV = ["Overige", []];
const BLOKKEN = [
  ["Rolstoel", [["Bekleding", ["Rug kapot", "Zitting kapot"]], ["Remmen", ["Afstellen", "Kapot"]], ["Achterwielen", ["Hoepels aandraaien", "Hoepel kapot"]], ["Voorwielen", ["Wielen vervangen", "Haren", "Lagers"]], ["Beensteunen", ["Kapot", "Missen"]], OV]],
  ["Rollator", [["Wielen", ["Voor", "Achter"]], ["Remmen en parkeerrem", ["Rem kapot", "Remmen afstellen"]], ["Vergrendeling tegen inklappen", ["Vergrendeling kapot", "Vergrendeling mist"]], ["Inklappen", []], OV]],
  ["Bed", [["Keuring (NEN 3140)", ["Deze keuring uitvoeren"]], ["Wielen (indien aanwezig)", ["Wiel kapot"]], ["Bedhekken en bedhekpennen", ["Bedhekken v.v.", "Geleiders stroef", "Vergrendeling"]], ["Kop- en voetschotten", []], ["Elektrisch gedeelte", ["Handbediening kapot", "Adapter kapot", "Motor kapot"]], OV]],
  ["Douche(toilet)stoel", [["Wielen (indien aanwezig)", ["Wiel kapot"]], ["Rugleuning en zitting", ["Rug kapot", "Zitting kapot", "Schroefjes missen"]], OV]],
  ["Bedleestafel", [["Wielen (indien aanwezig)", ["Haren tussen de wielen", "Wiel kapot"]], ["Blad", []], ["Verstelschroeven", []], OV]],
  ["Lift", [["Stigah-keuring en NEN 3140", ["Deze keuring uitvoeren"]], ["Wielen", ["Kapot", "Remmen niet"]], ["Accu", ["Kapot", "Geen lader"]], ["Compleet", []], ["Elektrisch gedeelte", ["Motor kapot", "Handbediening kapot"]], OV]],
  ["Tilband", [["Stigah-keuring", ["Deze keuring uitvoeren"]], ["Visueel", []], OV]],
  ["Trippelstoel", [["Wielen", ["Haren", "Schroefjes missen", "Wiel kapot"]], ["Rem", ["Rem v.v.", "Kapot"]], ["Bekleding", ["Zitting kapot", "Rug kapot"]], ["Technisch gedeelte", ["Stoel daalt niet"]], OV]],
  ["Overige artikelen", [["Overige", []]]],
];
const ruimte = (n) => new Paragraph({ children: [], spacing: { before: n } });
const inhoud = [header, p([t("Vink bij Rep aan wat gerepareerd is en kruis de opmerking aan die past. Schrijf de rest bij Overige.", { size: 15, bold: true, color: ROOD })], { spacing: { before: 90, after: 60 } }), velden];
BLOKKEN.forEach(([n, pt]) => { inhoud.push(ruimte(60), blok(n, pt)); });

const doc = new Document({
  styles: { default: { document: { run: { font: "Arial", size: 15 } } } },
  sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 500, bottom: 400, left: 500, right: 500 } } }, children: inhoud }],
});
Packer.toBuffer(doc).then((b) => fs.writeFileSync(__dirname + "/Reparatiekaart-technische-dienst.docx", b));
