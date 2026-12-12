/**
 * PDF of an assessment filled with a form template. Generic: every title and label comes from the
 * template data. Same page geometry, title guard and closing anchor as the professional report
 * (signature kept with the last content); empty fields never reach this file (filledSections).
 * The document never mentions AI.
 */
import type jsPDF from "jspdf";
import { applyPdfBranding, applyPdfInk } from "@/lib/pdfBranding";
import { formatDay, type FieldEntry, type SectionEntries } from "@/lib/formTemplate";
import { councilLabel, type ProfessionalReportKit } from "./professionalAssessmentReport";
import type { ResponsibleProfessional } from "./generatePdf";

type RGB = [number, number, number];

export interface FormTemplatePdfInput {
  documentTitle: string;
  templateName: string;
  patientName: string;
  /** ISO day (YYYY-MM-DD). */
  assessmentDate: string;
  sections: SectionEntries[];
  professional?: ResponsibleProfessional;
  logoUrl?: string | null;
  language?: "pt" | "en" | "es";
}

interface Assets { logo: { dataUrl: string; natW: number; natH: number } | null; signature: { dataUrl: string; w: number; h: number } | null }

export async function buildFormTemplateDoc(input: FormTemplatePdfInput, k: ProfessionalReportKit): Promise<jsPDF> {
  let signature: Assets["signature"] = null;
  const sig = input.professional?.signatureImageDataUrl;
  if (sig) {
    try {
      const dims = await k.measureImage(sig);
      const fit = k.fitContain(dims.natW, dims.natH, 60, 18);
      if (fit.w > 0 && fit.h > 0) signature = { dataUrl: sig, w: fit.w, h: fit.h };
    } catch { /* text-only block */ }
  }
  const assets: Assets = { logo: input.logoUrl ? await k.loadExternalImageAsBase64(input.logoUrl) : null, signature };
  const first = render(input, k, assets, -1);
  return first.retryAt ? render(input, k, assets, first.retryAt).doc : first.doc;
}

function render(input: FormTemplatePdfInput, k: ProfessionalReportKit, assets: Assets, forceAt: number): { doc: jsPDF; retryAt?: number } {
  const { COLORS, MARGIN, PAGE_WIDTH, CONTENT_WIDTH, SECTION_X, SECTION_TEXT_W, PAGE_BOTTOM } = k as {
    COLORS: Record<string, RGB>; MARGIN: number; PAGE_WIDTH: number; CONTENT_WIDTH: number; SECTION_X: number; SECTION_TEXT_W: number; PAGE_BOTTOM: number;
  };
  const doc: jsPDF = k.createPdfDoc();
  (doc as unknown as { __sectionTitleSpacing: { before: number; after: number } }).__sectionTitleSpacing = { before: 6, after: 3 };
  const palette = applyPdfBranding(doc, null);
  applyPdfInk(doc);
  const lang = input.language || "pt";
  const T = (pt: string, en: string, es?: string) => (lang === "pt" ? pt : lang === "es" ? es ?? en : en);
  const locale = lang === "pt" ? "pt-BR" : lang === "es" ? "es-ES" : "en-US";
  const today = new Date();
  const shortToday = today.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
  const prof = input.professional;
  const council = councilLabel(prof, lang);
  const clean = (t: unknown) => k.sanitizePdfText(String(t ?? "")) as string;

  const BODY = 10;
  const LH = 4.6;
  const font = (weight: "normal" | "bold" | "italic", size: number, color: RGB) => {
    doc.setFont("Inter", weight);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const split = (text: string, width: number): string[] => {
    const lines = doc.splitTextToSize(text, width);
    return Array.isArray(lines) ? lines : [lines];
  };

  // Closing anchor: each unit reports where it starts; a second pass may break before the last one.
  let markCount = 0;
  let lastMark = { idx: 0, page: 0, y: 0 };
  let skipNext = false;
  const mark = (y: number): number => {
    if (skipNext) { skipNext = false; return y; }
    markCount += 1;
    if (markCount === forceAt) { doc.addPage(); return MARGIN; }
    lastMark = { idx: markCount, page: doc.getNumberOfPages(), y };
    return y;
  };
  const title = (y: number, text: string, guard = 22): number => {
    skipNext = false;
    const next = k.renderSectionTitle(doc, mark(y), text, COLORS.primary, guard);
    skipNext = true;
    return next;
  };
  const room = (y: number, need: number): number => (y + need > PAGE_BOTTOM ? (doc.addPage(), MARGIN) : y);

  /** Prose that may break between lines, never leaving one line alone on either side. */
  const flow = (y: number, text: string, x = SECTION_X, width = SECTION_TEXT_W): number => {
    const paragraphs = clean(text).split(/\n+/).map((p) => p.trim()).filter(Boolean);
    paragraphs.forEach((paragraph, index) => {
      font("normal", BODY, COLORS.foreground);
      const lines = split(paragraph, width);
      if (index > 0) y += 1.2;
      y = room(y, Math.min(lines.length, 2) * LH);
      lines.forEach((line, i) => {
        const tailAlone = i === lines.length - 2 && lines.length >= 3 && y + LH <= PAGE_BOTTOM && y + LH * 2 > PAGE_BOTTOM;
        if (y + LH > PAGE_BOTTOM || tailAlone) { doc.addPage(); y = MARGIN; }
        font("normal", BODY, COLORS.foreground);
        doc.text(line, x, y + BODY * 0.33);
        y += LH;
      });
    });
    return y;
  };

  // ── Header band: the template's own logo and titles ──
  k.drawRoundedRect(doc, 0, 0, PAGE_WIDTH, 36, 0, COLORS.primary);
  let textX = MARGIN;
  if (assets.logo) {
    const box = k.fitContain(assets.logo.natW, assets.logo.natH, 40, 16);
    k.drawRoundedRect(doc, MARGIN, (36 - box.h - 4) / 2, box.w + 4, box.h + 4, 2, COLORS.white);
    k.drawBrandLogo(doc, assets.logo, MARGIN + 2, (36 - box.h) / 2, box.w, box.h);
    textX = MARGIN + box.w + 9;
  }
  const headW = PAGE_WIDTH - MARGIN - textX;
  font("bold", 19, palette.foreground as RGB);
  doc.text(k.truncateToWidth(doc, clean(input.documentTitle || input.templateName), headW), textX, 17.5);
  if (input.documentTitle && input.templateName) {
    font("normal", 10.5, palette.foreground as RGB);
    doc.text(k.truncateToWidth(doc, clean(input.templateName), headW), textX, 24.5);
  }
  font("normal", 7.5, palette.foreground as RGB);
  doc.text(`${T("Emitido em", "Issued on", "Emitido el")} ${shortToday}`, PAGE_WIDTH - MARGIN, 32.5, { align: "right" });

  let y = 44;

  // ── Data strip ──
  {
    const cols = [
      { label: T("Paciente", "Patient", "Paciente"), value: clean(input.patientName) || "—", extra: "" },
      { label: T("Data da avaliação", "Assessment date", "Fecha de evaluación"), value: formatDay(input.assessmentDate, lang) || "—", extra: "" },
      ...(prof?.name ? [{ label: T("Fisioterapeuta", "Physiotherapist", "Fisioterapeuta"), value: prof.name, extra: council }] : []),
    ];
    const widths = cols.length === 3 ? [CONTENT_WIDTH * 0.38, CONTENT_WIDTH * 0.22, CONTENT_WIDTH * 0.4] : [CONTENT_WIDTH * 0.6, CONTENT_WIDTH * 0.4];
    let x = MARGIN;
    let maxH = 0;
    cols.forEach((col, i) => {
      font("normal", 7, COLORS.muted);
      doc.text(col.label.toUpperCase(), x, y + 2.5);
      font("bold", 10, COLORS.foreground);
      const lines = split(col.value, widths[i] - 3.5).slice(0, 2);
      lines.forEach((line, j) => doc.text(line, x, y + 7.6 + j * 4.4));
      let h = 7.6 + lines.length * 4.4;
      if (col.extra) { font("normal", 8.5, COLORS.foreground); doc.text(k.truncateToWidth(doc, col.extra, widths[i] - 3), x, y + h - 0.4); h += 4; }
      maxH = Math.max(maxH, h);
      x += widths[i];
    });
    y += maxH;
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
    y += 4;
  }

  // ── Field renderers ──
  const VALUE_W = 46;
  const drawShort = (y0: number, e: FieldEntry): number => {
    font("normal", BODY, COLORS.foreground);
    const labelLines = split(clean(e.label), SECTION_TEXT_W - VALUE_W - 4);
    font("bold", BODY, COLORS.foreground);
    const valueLines = e.value ? split(clean(e.value), VALUE_W) : [];
    const detailLines = e.detail ? split(`${clean(e.detail.label)} ${clean(e.detail.text)}`, SECTION_TEXT_W - 4) : [];
    const rows = Math.max(labelLines.length, valueLines.length);
    let yy = room(mark(y0), rows * LH + Math.min(detailLines.length, 2) * LH + 1);
    font("normal", BODY, COLORS.foreground);
    labelLines.forEach((line, i) => doc.text(line, SECTION_X, yy + BODY * 0.33 + i * LH));
    font("bold", BODY, COLORS.foreground);
    valueLines.forEach((line, i) => doc.text(line, SECTION_X + SECTION_TEXT_W, yy + BODY * 0.33 + i * LH, { align: "right" }));
    yy += rows * LH;
    for (const line of detailLines) {
      yy = room(yy, LH);
      font("normal", 9.2, COLORS.muted);
      doc.text(line, SECTION_X + 4, yy + 3.1);
      yy += 4.2;
    }
    return yy + 1.6;
  };

  const drawLong = (y0: number, e: FieldEntry): number => {
    font("bold", BODY, COLORS.foreground);
    const labelLines = split(clean(e.label), SECTION_TEXT_W);
    let yy = room(mark(y0), labelLines.length * LH + LH * 2);
    font("bold", BODY, COLORS.foreground);
    labelLines.forEach((line, i) => doc.text(line, SECTION_X, yy + BODY * 0.33 + i * LH));
    yy += labelLines.length * LH + 0.6;
    return flow(yy, e.value) + 2.4;
  };

  /** Short answers flagged compact share a row: small label, value in bold under it. */
  const drawCompactRow = (y0: number, group: FieldEntry[]): number => {
    const perRow = 3;
    const cellW = SECTION_TEXT_W / perRow;
    let yy = y0;
    for (let i = 0; i < group.length; i += perRow) {
      const cells = group.slice(i, i + perRow).map((e) => {
        font("normal", 7.6, COLORS.muted);
        const label = split(clean(e.label), cellW - 5).slice(0, 3);
        font("bold", BODY, COLORS.foreground);
        const value = split(clean(e.value), cellW - 5).slice(0, 3);
        return { label, value };
      });
      const labelH = Math.max(...cells.map((c) => c.label.length)) * 3.3;
      const h = labelH + Math.max(...cells.map((c) => c.value.length)) * LH + 1.2;
      yy = room(mark(yy), h);
      cells.forEach((cell, j) => {
        const x = SECTION_X + j * cellW;
        font("normal", 7.6, COLORS.muted);
        cell.label.forEach((line, n) => doc.text(line, x, yy + 2.6 + n * 3.3));
        font("bold", BODY, COLORS.foreground);
        cell.value.forEach((line, n) => doc.text(line, x, yy + labelH + 3.6 + n * LH));
      });
      yy += h + 2.2;
    }
    return yy;
  };

  const drawGrid = (y0: number, e: FieldEntry): number => {
    const grid = e.grid!;
    const ROW_H = 6.4;
    const firstW = Math.min(64, SECTION_TEXT_W * 0.42);
    const colW = Math.min(34, (SECTION_TEXT_W - firstW) / Math.max(1, grid.columns.length));
    const tableW = firstW + colW * grid.columns.length;
    const need = LH + 1.5 + ROW_H * (grid.rows.length + 1) + 2;
    let yy = room(mark(y0), Math.min(need, PAGE_BOTTOM - MARGIN));
    font("bold", BODY, COLORS.foreground);
    doc.text(k.truncateToWidth(doc, clean(e.label), SECTION_TEXT_W), SECTION_X, yy + BODY * 0.33);
    yy += LH + 1.5;
    const header = () => {
      k.drawRoundedRect(doc, SECTION_X, yy, tableW, ROW_H, 1, COLORS.primaryLight);
      font("bold", 8.4, COLORS.foreground);
      grid.columns.forEach((c, i) => doc.text(k.truncateToWidth(doc, clean(c), colW - 2), SECTION_X + firstW + i * colW + colW / 2, yy + 4.3, { align: "center" }));
      yy += ROW_H;
    };
    header();
    for (const row of grid.rows) {
      if (yy + ROW_H > PAGE_BOTTOM) { doc.addPage(); yy = MARGIN; header(); }
      font(row.computed ? "bold" : "normal", 9.4, COLORS.foreground);
      doc.text(k.truncateToWidth(doc, clean(row.label), firstW - 3), SECTION_X + 2, yy + 4.3);
      row.cells.forEach((cell, i) => doc.text(cell || "—", SECTION_X + firstW + i * colW + colW / 2, yy + 4.3, { align: "center" }));
      yy += ROW_H;
      doc.setDrawColor(...COLORS.border);
      doc.setLineWidth(0.2);
      doc.line(SECTION_X, yy, SECTION_X + tableW, yy);
    }
    return yy + 3.4;
  };

  // ── Sections ──
  let lastGroup = "";
  for (const { section, entries } of input.sections) {
    if (section.group && section.group !== lastGroup) {
      y = room(mark(y + 4), 40);
      k.drawRoundedRect(doc, MARGIN, y, CONTENT_WIDTH, 8, 2, COLORS.primaryLight);
      font("bold", 10.5, COLORS.primary);
      doc.text(k.truncateToWidth(doc, clean(section.group).toUpperCase(), CONTENT_WIDTH - 12), SECTION_X, y + 5.4);
      y += 9;
      skipNext = true;
    }
    lastGroup = section.group || "";
    y = title(y, clean(section.title));
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (e.kind === "short" && e.field.compact && !e.detail && e.value) {
        const group = [e];
        while (i + 1 < entries.length && entries[i + 1].kind === "short" && entries[i + 1].field.compact && !entries[i + 1].detail && entries[i + 1].value) group.push(entries[++i]);
        y = drawCompactRow(y, group);
      } else if (e.kind === "short") y = drawShort(y, e);
      else if (e.kind === "long") y = drawLong(y, e);
      else if (e.kind === "grid") y = drawGrid(y, e);
      else y = drawShort(y, { ...e, value: "", detail: { label: T("Anexos:", "Attachments:", "Adjuntos:"), text: e.value } });
    }
  }

  // ── Closing: signature kept with the last content ──
  const sigImg = assets.signature;
  const signatureH = prof?.name ? 8 + (sigImg ? sigImg.h + 1 : 9) + 4.6 + (council ? 4.2 : 0) + 4.2 + 1 : 0;
  if (signatureH > 0) {
    const SAFE_BOTTOM = 277;
    if (y + signatureH > SAFE_BOTTOM) {
      const anchored = lastMark.idx > 0 && lastMark.page === doc.getNumberOfPages() && lastMark.y > MARGIN + 2;
      if (forceAt < 0 && anchored) return { doc, retryAt: lastMark.idx };
      doc.addPage();
      y = MARGIN;
    }
    y += 8;
    if (sigImg) {
      try { doc.addImage(sigImg.dataUrl, "PNG", (PAGE_WIDTH - sigImg.w) / 2, y, sigImg.w, sigImg.h, undefined, "FAST"); } catch { /* text-only block */ }
      y += sigImg.h + 1;
    } else {
      y += 9;
    }
    doc.setDrawColor(...COLORS.muted);
    doc.setLineWidth(0.4);
    doc.line((PAGE_WIDTH - 80) / 2, y, (PAGE_WIDTH + 80) / 2, y);
    y += 4.6;
    font("bold", 9.5, COLORS.foreground);
    doc.text(k.truncateToWidth(doc, prof!.name, CONTENT_WIDTH - 4), PAGE_WIDTH / 2, y, { align: "center" });
    if (council) { y += 4.2; font("normal", 8.5, COLORS.foreground); doc.text(k.truncateToWidth(doc, council, CONTENT_WIDTH - 4), PAGE_WIDTH / 2, y, { align: "center" }); }
    y += 4.2;
    font("normal", 8, COLORS.muted);
    const longDate = today.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
    doc.text(prof!.city?.trim() ? `${prof!.city.trim()}, ${longDate}` : `${T("Emitido em", "Issued on", "Emitido el")} ${shortToday}`, PAGE_WIDTH / 2, y, { align: "center" });
  }

  // ── Footer on every page: issuer, council, date and page X/Y ──
  const total = doc.getNumberOfPages();
  const footer = [prof?.name, council, shortToday].filter(Boolean).join(" · ");
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(...COLORS.primary);
    doc.setLineWidth(0.6);
    doc.line(MARGIN, 284, PAGE_WIDTH - MARGIN, 284);
    font("normal", 7.5, COLORS.muted);
    doc.text(`${i}/${total}`, PAGE_WIDTH - MARGIN, 289.5, { align: "right" });
    doc.text(k.truncateToWidth(doc, footer, CONTENT_WIDTH - 16), MARGIN, 289.5);
  }
  return { doc };
}
