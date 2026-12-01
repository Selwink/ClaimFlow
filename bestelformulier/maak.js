const fs = require("fs");
const { ImageRun, Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ShadingType, VerticalAlign, HeightRule } = require("docx");
const ROOD = "AE2535", INK = "1A1A1A", GRIJS = "6B6E7A", LIJN = "BFC3CB", LICHT = "F6F4F0";
const W = 10466; // A4 width minus 0.7in margins
const geen = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const dun = { style: BorderStyle.SINGLE, size: 6, color: LIJN };
const rand = (b) => ({ top: b, bottom: b, left: b, right: b });
const t = (text, o = {}) => new TextRun({ text, font: "Arial", ...o });
const p = (runs, o = {}) => new Paragraph({ children: Array.isArray(runs) ? runs : [runs], ...o });

// a labelled writing box
const vak = (label, hint, hoogte, breedte) => new TableCell({
  width: { size: breedte, type: WidthType.DXA }, borders: rand(dun), margins: { top: 100, bottom: 100, left: 160, right: 160 },
  children: [p([t(label.toUpperCase(), { size: 16, bold: true, color: ROOD, characterSpacing: 20 })]), ...(hint ? [p([t(hint, { size: 16, color: GRIJS, italics: true })])] : []),
    new Paragraph({ children: [], spacing: { before: hoogte } })],
});
const rij = (cellen) => new TableRow({ children: cellen, cantSplit: true });
const blok = (cols, cellen) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cols, rows: [rij(cellen)] });
const ruimte = (n = 160) => new Paragraph({ children: [], spacing: { before: n } });
const kop = (tekst, nr) => p([t(`${nr}  `, { size: 22, bold: true, color: ROOD }), t(tekst, { size: 22, bold: true, color: INK })], { spacing: { before: 220, after: 100 }, keepNext: true });
const vinkje = (tekst) => [t("☐  ", { size: 22, color: INK }), t(`${tekst}      `, { size: 20, color: INK })];

// header band
const header = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: [6200, 4266],
  rows: [rij([
    new TableCell({ width: { size: 6200, type: WidthType.DXA }, borders: rand(geen), shading: { type: ShadingType.CLEAR, fill: ROOD, color: "auto" }, verticalAlign: VerticalAlign.CENTER, margins: { top: 220, bottom: 220, left: 300, right: 200 },
      children: [p([t("Garantie- & bestelformulier", { size: 38, bold: true, color: "FFFFFF" })]), p([t("Werkplaats", { size: 28, color: "FFFFFF" })])] }),
    new TableCell({ width: { size: 4266, type: WidthType.DXA }, borders: { top: { style: BorderStyle.SINGLE, size: 12, color: ROOD }, bottom: { style: BorderStyle.SINGLE, size: 12, color: ROOD }, right: { style: BorderStyle.SINGLE, size: 12, color: ROOD }, left: geen }, verticalAlign: VerticalAlign.CENTER, margins: { left: 240, right: 240 },
      children: [p([new ImageRun({ type: "png", data: fs.readFileSync(__dirname + "/../claimflow/public/werkplaats/medipoint-logo.png"), transformation: { width: 190, height: 46 } })], { alignment: AlignmentType.CENTER })] }),
  ])],
});

// order lines: only what and how many
const kols = [8466, 2000];
const ROODDUN = { style: BorderStyle.SINGLE, size: 10, color: ROOD };
const kopCel = (tekst, b) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: rand(ROODDUN), shading: { type: ShadingType.CLEAR, fill: ROOD, color: "auto" }, margins: { top: 90, bottom: 90, left: 160, right: 160 },
  children: [p([t(tekst, { size: 20, bold: true, color: "FFFFFF" })])] });
const leegCel = (b, i) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: rand(ROODDUN), shading: { type: ShadingType.CLEAR, fill: i % 2 ? LICHT : "FFFFFF", color: "auto" }, children: [p([t("")])] });
const regels = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: kols,
  rows: [rij(["Welk onderdeel?", "Aantal"].map((x, i) => kopCel(x, kols[i]))),
    ...Array.from({ length: 5 }, (_, r) => new TableRow({ height: { value: 560, rule: HeightRule.ATLEAST }, children: kols.map((b) => leegCel(b, r)) }))],
});
const ROODRAND = { style: BorderStyle.SINGLE, size: 12, color: ROOD };
const groot = (label, hint, breedte, hoog = 380, span = 1) => new TableCell({ columnSpan: span,
  width: { size: breedte, type: WidthType.DXA }, borders: rand(ROODRAND), margins: { top: 100, bottom: 100, left: 180, right: 180 },
  children: [p([t(label, { size: 21, bold: true, color: INK })]), p([t(hint, { size: 15, color: GRIJS })]), new Paragraph({ children: [], spacing: { before: hoog } })],
});
const grootBlok = (rijen) => new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: rijen[0].map((c) => c[2]),
  rows: rijen.map((r) => rij(r.map(([l, h, b, hoog, span]) => (l === "NAMEN" ? namenVak(b) : groot(l, h, b, hoog, span))))) });
// monteur: each name in its own little box to circle
const naamKaart = (naam) => new TableCell({ width: { size: 1250, type: WidthType.DXA }, borders: rand({ style: BorderStyle.SINGLE, size: 10, color: ROOD }), verticalAlign: VerticalAlign.CENTER,
  shading: { type: ShadingType.CLEAR, fill: "F7F1F1", color: "auto" }, margins: { top: 50, bottom: 50, left: 40, right: 40 },
  children: [p([t(naam, { size: 21, bold: true, color: ROOD })], { alignment: AlignmentType.CENTER })] });
const tussen = () => new TableCell({ width: { size: 110, type: WidthType.DXA }, borders: rand(geen), children: [p([])] });
const namenVak = (b) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: rand(ROODRAND), margins: { top: 100, bottom: 100, left: 180, right: 180 },
  children: [p([t("Monteur", { size: 21, bold: true, color: INK })]), p([t("Omcirkel je naam", { size: 15, color: GRIJS })], { spacing: { after: 80 } }),
    new Table({ width: { size: 3970, type: WidthType.DXA }, columnWidths: [1250, 110, 1250, 110, 1250], rows: [new TableRow({ height: { value: 380, rule: HeightRule.ATLEAST }, children: [naamKaart("Mick"), tussen(), naamKaart("Peter"), tussen(), naamKaart("Victor")] })] })] });

const doc = new Document({
  styles: { default: { document: { run: { font: "Arial", size: 20 } } } },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
    children: [
      header,
      p([t("Monteur: vul stap 1 t/m 3 in (het rode deel). De werkvoorbereider doet stap 4.", { size: 20, bold: true, color: ROOD })], { spacing: { before: 140, after: 40 } }),
      p([t("Waarvoor?   ", { size: 21, bold: true, color: INK }), ...vinkje("Garantie (iets is kapot)"), ...vinkje("Bestellen")], { spacing: { before: 120, after: 40 } }),
      kop("De voorziening", "1"),
      grootBlok([
        [["Voorzieningnummer", "Staat op de sticker of werkbon", 6066], ["NAMEN", "", 4400]],
        [["Framenummer", "Op het frame of de sticker \u00B7 alleen invullen bij garantie", 6066], ["Bouwjaar", "Maand-jaar, bijv. 08-25", 4400]],
      ]),
      kop("Wat is er kapot?", "2"),
      grootBlok([[["Probleem", "Alleen het kapotte onderdeel, kort: bijv. \u201cspindel defect\u201d", W, 560]]]),
      kop("Wat moet er besteld worden? (monteur)", "3"),
      p([t("Schrijf op welk onderdeel je nodig hebt en hoeveel, bijv. \u201cspindel Vela\u201d of \u201cachterwiel 12 inch\u201d.", { size: 18, color: GRIJS })], { spacing: { after: 80 } }),
      regels,
      kop("Voor de werkvoorbereider", "4"),
      blok([3489, 3489, 3488], [vak("Datum", "", 220, 3489), vak("Ordernummer", "", 220, 3489), vak("Klaar \u2713", "", 220, 3488)]),
      p([t("Medipoint · Werkplaats Meppel", { size: 15, color: GRIJS })], { alignment: AlignmentType.CENTER, spacing: { before: 240 } }),
    ],
  }],
});
Packer.toBuffer(doc).then((b) => fs.writeFileSync("Garantie-en-bestelformulier.docx", b));
