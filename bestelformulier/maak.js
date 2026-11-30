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
      children: [p([t("Bestelformulier", { size: 44, bold: true, color: "FFFFFF" })]), p([t("Werkplaats", { size: 28, color: "FFFFFF" })])] }),
    new TableCell({ width: { size: 4266, type: WidthType.DXA }, borders: { top: { style: BorderStyle.SINGLE, size: 12, color: ROOD }, bottom: { style: BorderStyle.SINGLE, size: 12, color: ROOD }, right: { style: BorderStyle.SINGLE, size: 12, color: ROOD }, left: geen }, verticalAlign: VerticalAlign.CENTER, margins: { left: 240, right: 240 },
      children: [p([new ImageRun({ type: "png", data: fs.readFileSync(__dirname + "/../claimflow/public/werkplaats/medipoint-logo.png"), transformation: { width: 190, height: 46 } })], { alignment: AlignmentType.CENTER })] }),
  ])],
});

// order lines: only what and how many
const kols = [8466, 2000];
const kopCel = (tekst, b) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: rand(dun), shading: { type: ShadingType.CLEAR, fill: INK, color: "auto" }, margins: { top: 90, bottom: 90, left: 160, right: 160 },
  children: [p([t(tekst, { size: 20, bold: true, color: "FFFFFF" })])] });
const leegCel = (b, i) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: rand(dun), shading: { type: ShadingType.CLEAR, fill: i % 2 ? LICHT : "FFFFFF", color: "auto" }, children: [p([t("")])] });
const regels = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: kols,
  rows: [rij(["Welk onderdeel?", "Aantal"].map((x, i) => kopCel(x, kols[i]))),
    ...Array.from({ length: 6 }, (_, r) => new TableRow({ height: { value: 640, rule: HeightRule.ATLEAST }, children: kols.map((b) => leegCel(b, r)) }))],
});
const groot = (label, hint, breedte) => new TableCell({
  width: { size: breedte, type: WidthType.DXA }, borders: rand({ style: BorderStyle.SINGLE, size: 12, color: ROOD }), margins: { top: 120, bottom: 120, left: 200, right: 200 },
  children: [p([t(label, { size: 24, bold: true, color: INK })]), p([t(hint, { size: 17, color: GRIJS })]), new Paragraph({ children: [], spacing: { before: 520 } })],
});

const doc = new Document({
  styles: { default: { document: { run: { font: "Arial", size: 20 } } } },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
    children: [
      header,
      p([t("Monteur: vul alleen het rode deel in. De werkvoorbereider doet de rest.", { size: 20, bold: true, color: ROOD })], { spacing: { before: 160, after: 60 } }),
      kop("Voor de monteur", "1"),
      blok([6466, 4000], [groot("Voorzieningnummer", "Staat op de sticker of werkbon", 6466), groot("Jouw naam", "Voornaam is genoeg", 4000)]),
      kop("Wat moet er besteld worden?", "2"),
      p([t("Schrijf gewoon op wat je nodig hebt, bijv. \u201cspindel Vela\u201d of \u201cachterwiel 12 inch\u201d.", { size: 18, color: GRIJS })], { spacing: { after: 80 } }),
      regels,
      p([...vinkje("Spoed"), ...vinkje("Valt onder garantie")], { spacing: { before: 160, after: 60 } }),
      kop("Voor de werkvoorbereider", "3"),
      blok([2616, 2617, 2617, 2616], [vak("Datum", "", 220, 2616), vak("Leverancier", "", 220, 2617), vak("Inkoopnummer", "", 220, 2617), vak("Besteld \u2713", "", 220, 2616)]),
      p([t("Medipoint · Werkplaats Meppel", { size: 15, color: GRIJS })], { alignment: AlignmentType.CENTER, spacing: { before: 240 } }),
    ],
  }],
});
Packer.toBuffer(doc).then((b) => fs.writeFileSync("Bestelformulier-werkplaats.docx", b));
