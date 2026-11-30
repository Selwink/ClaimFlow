const fs = require("fs");
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, BorderStyle, ShadingType, VerticalAlign, HeightRule } = require("docx");
const ROOD = "C8102E", INK = "1A1A1A", GRIJS = "6B6E7A", LIJN = "BFC3CB", LICHT = "F6F4F0";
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
      children: [p([t("✿ ", { size: 40, color: ROOD }), t("medipoint", { size: 44, bold: true, color: ROOD })], { alignment: AlignmentType.CENTER })] }),
  ])],
});

// order lines table
const kols = [1900, 4466, 1000, 3100];
const kopCel = (tekst, b) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: rand(dun), shading: { type: ShadingType.CLEAR, fill: INK, color: "auto" }, margins: { top: 80, bottom: 80, left: 120, right: 120 },
  children: [p([t(tekst, { size: 17, bold: true, color: "FFFFFF" })])] });
const leegCel = (b, i) => new TableCell({ width: { size: b, type: WidthType.DXA }, borders: rand(dun), shading: { type: ShadingType.CLEAR, fill: i % 2 ? LICHT : "FFFFFF", color: "auto" }, children: [p([t("")])] });
const regels = new Table({
  width: { size: W, type: WidthType.DXA }, columnWidths: kols,
  rows: [rij(["Artikelnummer", "Omschrijving onderdeel", "Aantal", "Leverancier"].map((x, i) => kopCel(x, kols[i]))),
    ...Array.from({ length: 9 }, (_, r) => new TableRow({ height: { value: 540, rule: HeightRule.ATLEAST }, children: kols.map((b) => leegCel(b, r)) }))],
});

const doc = new Document({
  styles: { default: { document: { run: { font: "Arial", size: 20 } } } },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } },
    children: [
      header,
      p([t("Vul dit formulier in en lever het in bij de werkvoorbereider. Velden met * zijn verplicht.", { size: 17, color: GRIJS })], { spacing: { before: 120 } }),
      kop("Gegevens", "1"),
      blok([3489, 3489, 3488], [vak("Datum *", "", 380, 3489), vak("Medewerker *", "", 380, 3489), vak("Voorzieningnummer *", "", 380, 3488)]),
      ruimte(80),
      blok([5233, 5233], [vak("Hulpmiddel / type", "bijv. Vela Tango 700E", 200, 5233), vak("Framenummer", "", 200, 5233)]),
      kop("Wat moet er besteld worden", "2"),
      regels,
      kop("Extra", "3"),
      p([...vinkje("Spoed"), ...vinkje("Garantie (LGAR)"), ...vinkje("Op voorraad zetten")], { spacing: { after: 100 } }),
      blok([W], [vak("Opmerkingen", "Bijv. reden van bestellen of waar het onderdeel naartoe moet", 900, W)]),
      kop("Voor de werkvoorbereider", "4"),
      blok([2616, 2617, 2617, 2616], [vak("Besteld op", "", 220, 2616), vak("Inkoopnummer", "", 220, 2617), vak("Verwacht binnen", "", 220, 2617), vak("Paraaf", "", 220, 2616)]),
      p([t("Medipoint · Werkplaats Meppel", { size: 15, color: GRIJS })], { alignment: AlignmentType.CENTER, spacing: { before: 240 } }),
    ],
  }],
});
Packer.toBuffer(doc).then((b) => fs.writeFileSync("Bestelformulier-werkplaats.docx", b));
