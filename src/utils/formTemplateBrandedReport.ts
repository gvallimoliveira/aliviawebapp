/**
 * Issued report of a form template, drawn with the template's own identity (lines, colours, fonts, logo:
 * all data). Generic: this file holds page geometry and text flow only, no title or sentence of any form.
 * Blocks arrive already composed (composeReport); a block without text or hidden by the professional
 * never reaches this file, so there is no empty heading. The document never mentions AI.
 */
import jsPDF from "jspdf";
import { listItems, type ReportBlock, type ReportFontRole, type ReportLayout } from "@/lib/formTemplateReport";

export interface BrandedImage { dataUrl: string; w: number; h: number }
export interface BrandedReportInput {
  layout: ReportLayout;
  blocks: ReportBlock[];
  issuer?: { name: string; council?: string; city?: string } | null;
  signature?: BrandedImage | null;
  logo?: BrandedImage | null;
  /** Font files (base64 TTF) by role; a missing role falls back to a built-in face. */
  fonts?: Partial<Record<ReportFontRole, string>>;
  /** Day the document is issued. */
  issuedOn?: Date;
  language?: "pt" | "en" | "es";
  /** Off only where the page content must stay readable (tests). */
  compress?: boolean;
}

type RGB = [number, number, number];
interface Word { text: string; bold: boolean; w: number }

const PAGE_W = 595.28;
const LEFT = 59.53;
const WIDTH = 476.22;
const BOTTOM = 782;
/** The closing may use the foot of the page that running text keeps clear. */
const CLOSING_BOTTOM = 812;
const NEXT_PAGE_TOP = 62;
const BODY = 12;
const LEADING = 16.5;
const HEADING = 14;

const rgb = (hex: string): RGB => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const fit = (img: BrandedImage, maxW: number, maxH: number) => { const r = Math.min(maxW / img.w, maxH / img.h); return { w: img.w * r, h: img.h * r }; };
const imageFormat = (dataUrl: string) => (/^data:image\/jpe?g/i.test(dataUrl) ? "JPEG" : "PNG");

/** Place, date and signature never sit alone on a page: when they would, the last block moves with them. */
export function buildBrandedReportDoc(input: BrandedReportInput): jsPDF {
  const first = render(input, -1);
  return first.closingAlone && input.blocks.length > 1 ? render(input, input.blocks.length - 1).doc : first.doc;
}

function render(input: BrandedReportInput, breakBefore: number): { doc: jsPDF; closingAlone: boolean } {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: input.compress !== false });
  const { layout } = input;
  const primary = rgb(layout.theme.primary);
  const accent = rgb(layout.theme.accent);
  const INK: RGB = [0, 0, 0];

  const face: Record<ReportFontRole, [string, string]> = { identity: ["helvetica", "bold"], issuer: ["helvetica", "normal"], heading: ["helvetica", "bold"], body: ["helvetica", "normal"], bold: ["helvetica", "bold"] };
  for (const role of Object.keys(face) as ReportFontRole[]) {
    const data = input.fonts?.[role];
    if (!data) continue;
    try {
      doc.addFileToVFS(`report-${role}.ttf`, data);
      doc.addFont(`report-${role}.ttf`, `report-${role}`, "normal");
      face[role] = [`report-${role}`, "normal"];
    } catch { /* built-in face stays */ }
  }
  const use = (role: ReportFontRole, size: number, color: RGB) => { doc.setFont(face[role][0], face[role][1]); doc.setFontSize(size); doc.setTextColor(...color); };

  let y = 0;
  const title = (top: number) => { if (!layout.title) return; use("heading", HEADING, primary); doc.text(layout.title, LEFT, top + HEADING * 0.8); };
  const newPage = () => { doc.addPage(); title(NEXT_PAGE_TOP); y = layout.title ? NEXT_PAGE_TOP + 27 : NEXT_PAGE_TOP; };
  const room = (need: number) => { if (y + need > BOTTOM) newPage(); };

  /** Words measured with their own face, so a bold lead-in and the prose after it share one justified line. */
  const measure = (runs: Array<{ text: string; bold: boolean }>, size: number): Word[] => {
    const words: Word[] = [];
    for (const run of runs) {
      use(run.bold ? "bold" : "body", size, INK);
      for (const text of run.text.split(/\s+/).filter(Boolean)) words.push({ text, bold: run.bold, w: doc.getTextWidth(text) });
    }
    return words;
  };
  const wrap = (words: Word[], width: number, space: number): Word[][] => {
    const lines: Word[][] = [];
    let line: Word[] = [];
    let used = 0;
    for (const word of words) {
      const add = line.length ? space + word.w : word.w;
      if (line.length && used + add > width) { lines.push(line); line = [word]; used = word.w; } else { line.push(word); used += add; }
    }
    if (line.length) lines.push(line);
    return lines;
  };
  /** Draws a paragraph; never leaves its first or last line alone across a page break. */
  const paragraph = (runs: Array<{ text: string; bold: boolean }>, opts: { x?: number; width?: number; justify?: boolean; marker?: string } = {}) => {
    const indent = opts.marker ? 16 : 0;
    const x = (opts.x ?? LEFT) + indent;
    const width = (opts.width ?? WIDTH) - indent;
    use("body", BODY, INK);
    const space = doc.getTextWidth(" ");
    const lines = wrap(measure(runs, BODY), width, space);
    room(Math.min(lines.length, 2) * LEADING);
    lines.forEach((line, i) => {
      const lastTwoSplit = i === lines.length - 2 && lines.length >= 3 && y + LEADING <= BOTTOM && y + LEADING * 2 > BOTTOM;
      if (y + LEADING > BOTTOM || lastTwoSplit) newPage();
      if (i === 0 && opts.marker) { use("body", BODY, INK); doc.text(opts.marker, x - indent, y + BODY * 0.8); }
      const natural = line.reduce((sum, w) => sum + w.w, 0) + space * (line.length - 1);
      const stretch = opts.justify !== false && i < lines.length - 1 && line.length > 1 ? (width - natural) / (line.length - 1) : 0;
      let cx = x;
      for (const word of line) {
        use(word.bold ? "bold" : "body", BODY, INK);
        doc.text(word.text, cx, y + BODY * 0.8);
        cx += word.w + space + stretch;
      }
      y += LEADING;
    });
  };

  // ── First page: identity lines, issuer, logo, title ──
  use("identity", 14, accent);
  layout.identity.forEach((line, i) => doc.text(line, LEFT, 73.4 + 19.5 * i));
  let top = Math.max(73.4 + 19.5 * layout.identity.length + 22, 134.5);
  if (input.issuer?.name) {
    use("issuer", 12.6, INK);
    doc.text(input.issuer.name, LEFT, top);
    if (input.issuer.council) doc.text(input.issuer.council, LEFT, top + 17.3);
    top += input.issuer.council ? 17.3 : 0;
  }
  let headerBottom = top + 20;
  if (input.logo) {
    const box = fit(input.logo, 180, 104);
    try { doc.addImage(input.logo.dataUrl, imageFormat(input.logo.dataUrl), PAGE_W - 34.5 - box.w, 114, box.w, box.h, undefined, "FAST"); } catch { /* text-only header */ }
    headerBottom = Math.max(headerBottom, 114 + box.h - 14);
  }
  title(headerBottom);
  y = headerBottom + (layout.title ? 33 : 6);

  // ── Blocks ──
  let lastHeading = "";
  let first = true;
  input.blocks.forEach((block, index) => {
    const { def } = block;
    const heading = def.heading || "";
    if (index === breakBefore && !first) { newPage(); first = true; lastHeading = ""; }
    if (heading && heading !== lastHeading) {
      if (!first) y += 14;
      room(HEADING + 12 + LEADING * 2);
      use("heading", HEADING, primary);
      doc.text(heading, LEFT, y + HEADING * 0.8);
      y += HEADING + 12;
    } else if (!first) {
      y += def.lead ? 8 : 6;
    }
    lastHeading = heading;
    first = false;
    const lead = def.lead ? [{ text: def.lead, bold: true }] : [];
    if (def.style === "bullets" || def.style === "numbered") {
      if (lead.length) paragraph(lead, { justify: false });
      listItems(block.text).forEach((item, i) => { paragraph([{ text: item, bold: false }], { marker: def.style === "numbered" ? `${i + 1}.` : "•", justify: def.style === "bullets" }); y += 2; });
    } else {
      const paragraphs = block.text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
      paragraphs.forEach((p, i) => { if (i > 0) y += 4; paragraph([...(i === 0 ? lead : []), { text: p, bold: false }]); });
    }
  });

  // ── Closing: place, date and the issuer's own signature, kept together ──
  const lang = input.language || "pt";
  const locale = lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US";
  const longDate = (input.issuedOn || new Date()).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
  const sig = input.signature ? fit(input.signature, 198.43, 70.87) : null;
  const closingH = 30 + (sig ? sig.h + 6 : input.issuer?.name ? 46 : 0) + 22;
  const closingAlone = y + closingH > CLOSING_BOTTOM;
  if (closingAlone) newPage();
  y += closingAlone ? 6 : 30;
  const right = LEFT + WIDTH;
  if (sig && input.signature) {
    try { doc.addImage(input.signature.dataUrl, imageFormat(input.signature.dataUrl), right - sig.w, y, sig.w, sig.h, undefined, "FAST"); } catch { /* text-only closing */ }
    y += sig.h + 6;
  } else if (input.issuer?.name) {
    y += 30;
    doc.setDrawColor(120, 120, 120);
    doc.setLineWidth(0.6);
    doc.line(right - 170, y, right, y);
    use("body", 9.5, INK);
    doc.text(input.issuer.name, right - 85, y + 11, { align: "center", maxWidth: 170 });
    y += 16;
  }
  use("body", 14, INK);
  doc.text(`${input.issuer?.city?.trim() ? `${input.issuer.city.trim()}, ` : ""}${longDate}.`, LEFT, y + 14 * 0.8);
  return { doc, closingAlone };
}

export const generateBrandedReportBlob = (input: BrandedReportInput): Blob => buildBrandedReportDoc(input).output("blob");
