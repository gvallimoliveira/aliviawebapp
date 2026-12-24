/**
 * Assessment report issued by a professional or a clinic (layout approved on 10/12/2026):
 * page 1 is a fixed summary, the anamnesis opens page 2, the mobility table adapts to dated
 * re-measurements and the closing term + signature never sit alone on a page.
 * The patient self-assessment report keeps its own layout in generatePdf.ts.
 */
import type jsPDF from "jspdf";
import { signatureForDisplay } from "@/lib/cleanSignature";
import { applyPdfBranding, applyPdfInk } from "@/lib/pdfBranding";
import { isPreventiveAssessment } from "@/lib/assessmentPurpose";
import { hasSeniorModule } from "@/lib/seniorSynthesis";
import { seniorFrontPage } from "@/lib/seniorPresentation";
import { assessmentAge, gripFacts } from "@/lib/assessmentFacts";
import { hasProfessionalPlan, readProfessionalPlan, fallbackImpressionObjectives } from "@/lib/professionalPlan";
import { goalLine } from "@/lib/therapeuticGoals";
import { withReportText } from "@/lib/reportTextRevision";
import { stepsStepDef } from "@/lib/stepsPhase";
import { preventionGoalLabels } from "@/components/assessment/AssessmentPurposeFields";
import { assessmentFollowUp, readStrengthRow } from "@/lib/measurementEvolution";
import { STRENGTH_KIND } from "@/components/dashboard/patient-evolution/measurementKinds";
import {
  buildAdmReport, dedupeSummary, reportIndicators, reportMeasure, reportOptionLabel, reportSigned, stripColumnWidths, tidyTypedText, withoutMethodAcronym,
  type AdmReportRow,
  currentDifference, reportNumber, reportPain } from "@/lib/assessmentReportData";
import { questionnaires } from "@/data/questionnaireData";
import { tromAmbiguous, tromLine, tromTitle } from "@/lib/shoulderTromText";
import type { PdfOptions, ResponsibleProfessional } from "./generatePdf";
import { withLaslettText } from "@/lib/laslettCluster";

type RGB = [number, number, number];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type ProfessionalReportKit = Record<string, any>;

/** A professional or a clinic issues the report; a pure self-assessment carries only the platform lead. */
export const isProfessionalAssessmentReport = (o: PdfOptions): boolean =>
  (!!o.responsibleProfessional && !o.responsibleProfessional.platformResponsible) || !!o.clinicName || !!o.clinicLogoUrl;

/** "CREFITO 12345-F", "CREF 123", or "" when the issuer has no council on file. */
export function councilLabel(prof: ResponsibleProfessional | undefined, lang: string): string {
  if (!prof || prof.isStudent) return "";
  if (prof.councilNumber) {
    const type = prof.councilType === "OTHER" ? (lang === "pt" ? "Registro" : lang === "es" ? "Registro" : "Registration") : prof.councilType || "CREFITO";
    return `${type} ${prof.councilNumber}`;
  }
  return prof.crefito ? `CREFITO ${prof.crefito}` : "";
}

/** Footer text per issuer (approved wording). */
export function reportFooterLabel(o: Pick<PdfOptions, "clinicName" | "responsibleProfessional">, lang: string): string {
  const prof = o.responsibleProfessional;
  const council = councilLabel(prof, lang);
  if (o.clinicName) return [o.clinicName, prof?.name ? `${prof.name}${council ? ` (${council})` : ""}` : "", "Aliv.iA"].filter(Boolean).join(" · ");
  if (prof?.name) return lang === "pt" ? `Elaborado por ${prof.name} com apoio da Aliv.iA` : lang === "es" ? `Elaborado por ${prof.name} con apoyo de Aliv.iA` : `Prepared by ${prof.name} with support from Aliv.iA`;
  return "Aliv.iA";
}

/** Closing term of the supervised report; "reviewed" is stated only when the professional set the hypothesis. */
export function professionalReportTerm(reviewed: boolean, lang: string): string {
  if (lang === "pt") return "Texto organizado com apoio da Aliv.iA e revisado pelo fisioterapeuta responsável. A decisão clínica é do profissional.";
  if (lang === "es") return "Texto organizado con apoyo de Aliv.iA y revisado por el fisioterapeuta responsable. La decisión clínica es del profesional.";
  return "Text organized with support from Aliv.iA and reviewed by the responsible physiotherapist. The clinical decision is the professional's.";
}

/** "Queixa Principal" → "Queixa principal"; acronyms such as EVA keep their capitals. */
export const sentenceCase = (text: string): string =>
  text.split(" ").map((word, i) => (i === 0 || /^[^a-zà-ÿ]*$/.test(word.replace(/[()]/g, "")) && word.replace(/[^A-Za-zÀ-ÿ]/g, "").length > 1 ? word : word.charAt(0).toLowerCase() + word.slice(1))).join(" ");

interface Assets {
  logo: unknown;
  proLogo: unknown;
  signature: { dataUrl: string; w: number; h: number } | null;
  painMap: Array<{ view: string; dataUrl: string }>;
}

export async function buildProfessionalAssessmentDoc(input: PdfOptions, k: ProfessionalReportKit): Promise<jsPDF> {
  // Texto revisado pelo profissional para o relatório; o texto digitado segue intacto no prontuário.
  const o: PdfOptions = input.anamnesisData ? { ...input, anamnesisData: withReportText(input.anamnesisData) } : input;
  const clinic = !!(o.clinicName || o.clinicLogoUrl);
  const anamnesis = (o.anamnesisData || {}) as Record<string, any>;
  const regions: string[] = o.painRegions || anamnesis.painRegions || [];
  const originalSig = o.responsibleProfessional?.signatureImageDataUrl;
  const sig = originalSig ? await signatureForDisplay(originalSig) : undefined;
  let signature: Assets["signature"] = null;
  if (sig) {
    try {
      const dims = await k.measureImage(sig);
      const fit = k.fitContain(dims.natW, dims.natH, 70, 25);
      if (fit.w > 0 && fit.h > 0) signature = { dataUrl: sig, w: fit.w, h: fit.h };
    } catch { /* text-only block */ }
  }
  const assets: Assets = {
    logo: o.clinicLogoUrl ? ((await k.loadExternalImageAsBase64(o.clinicLogoUrl)) || (await k.loadLogoBase64())) : await k.loadLogoBase64(),
    proLogo: !clinic && o.professionalLogoUrl ? await k.loadExternalImageAsBase64(o.professionalLogoUrl) : null,
    signature,
    painMap: !isPreventiveAssessment(anamnesis) && regions.length > 0 ? await k.generatePainMapImages(regions).catch(() => []) : [],
  };
  const first = await render(o, k, assets, -1);
  // The closing block did not fit after the last content: draw again, taking the last unit along.
  return first.retryAt ? (await render(o, k, assets, first.retryAt)).doc : first.doc;
}

async function render(o: PdfOptions, k: ProfessionalReportKit, assets: Assets, forceAt: number): Promise<{ doc: jsPDF; retryAt?: number }> {
  const { COLORS, MARGIN, PAGE_WIDTH, CONTENT_WIDTH, SECTION_X, SECTION_TEXT_W, PAGE_BOTTOM } = k as {
    COLORS: Record<string, RGB>; MARGIN: number; PAGE_WIDTH: number; CONTENT_WIDTH: number; SECTION_X: number; SECTION_TEXT_W: number; PAGE_BOTTOM: number;
  };
  const doc: jsPDF = k.createPdfDoc();
  // Section rhythm: about 8 mm of air above a title and 3 mm below it, shared sections included.
  (doc as unknown as { __sectionTitleSpacing: { before: number; after: number } }).__sectionTitleSpacing = { before: 6, after: 3 };
  const branded = !!o.brandColor && /^#[\da-f]{6}$/i.test(o.brandColor);
  const palette = applyPdfBranding(doc, o.brandColor);
  if (!branded) applyPdfInk(doc);
  const lang = o.language === "pt" ? "pt" : o.language === "es" ? "es" : "en";
  const isPt = lang === "pt";
  const T = (pt: string, en: string, es?: string) => (lang === "pt" ? pt : lang === "es" ? es ?? en : en);
  const locale = isPt ? "pt-BR" : lang === "es" ? "es-ES" : "en-US";
  const shortDate = (d: Date) => d.toLocaleDateString(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
  const dayMonth = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString(locale, { day: "2-digit", month: "2-digit" });
  const today = new Date();
  const parsedAssessment = o.assessmentDate ? new Date(o.assessmentDate) : null;
  const assessmentDay = parsedAssessment && !Number.isNaN(parsedAssessment.getTime()) ? parsedAssessment : today;

  const prof = o.responsibleProfessional;
  const council = councilLabel(prof, lang);
  const clinic = !!(o.clinicName || o.clinicLogoUrl);
  const anamnesis = (o.anamnesisData || {}) as Record<string, any>;
  const preventive = isPreventiveAssessment(anamnesis);
  const senior = hasSeniorModule(anamnesis);
  const seniorFront = senior ? seniorFrontPage(anamnesis, lang, o.patientSex) : null;
  const diagnosis = (o.diagnosis || {}) as Record<string, any>;
  const regions: string[] = o.painRegions || anamnesis.painRegions || [];
  const reviewed = !!o.finalHypothesis?.trim();
  const hypothesis = o.finalHypothesis?.trim() || String(diagnosis.hypothesis || "").trim();
  const clean = (t: unknown) => {
    const text = withoutMethodAcronym(String(t || ""));
    return k.sanitizePdfText(lang === "en" ? text : text.replace(/(\d)\.(\d)/g, "$1,$2")) as string;
  };

  const BODY = 9.5;
  const LH = 4.4;
  const font = (weight: "normal" | "bold" | "italic", size: number, color: RGB) => {
    doc.setFont("Inter", weight);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const split = (text: string, width: number): string[] => {
    const lines = doc.splitTextToSize(text, width);
    return Array.isArray(lines) ? lines : [lines];
  };

  // ── Closing anchor: units report where they start; a second pass may break before the last one ──
  let markCount = 0;
  let lastMark = { idx: 0, page: 0, y: 0 };
  // The unit right after a section title is not an anchor: breaking there would orphan the title.
  let skipNext = false;
  const mark = (y: number): number => {
    if (skipNext) { skipNext = false; return y; }
    markCount += 1;
    if (markCount === forceAt) { doc.addPage(); return MARGIN; }
    lastMark = { idx: markCount, page: doc.getNumberOfPages(), y };
    return y;
  };
  const markRow = (y: number): { y: number; broke: boolean } => {
    const page = doc.getNumberOfPages();
    const next = mark(y);
    return { y: next, broke: doc.getNumberOfPages() !== page };
  };

  /** Shared renderers print raw decimals; outside English the report uses the decimal comma everywhere. */
  const withDecimalComma = (draw: () => number): number => {
    if (lang === "en") return draw();
    const target = doc as unknown as { text: (...args: unknown[]) => jsPDF };
    const original = target.text;
    const comma = (t: unknown) => (typeof t === "string" ? t.replace(/(\d)\.(\d)/g, "$1,$2") : t);
    target.text = (t: unknown, ...rest: unknown[]) => original.call(doc, Array.isArray(t) ? t.map(comma) : comma(t), ...rest);
    try { return draw(); } finally { target.text = original; }
  };

  const title = (y: number, text: string, guard = 24): number => {
    skipNext = false;
    const next = k.renderSectionTitle(doc, mark(y), text, COLORS.primary, guard);
    skipNext = true;
    return next;
  };

  /** Prose that may break between paragraphs and lines; never leaves a single line behind or ahead. */
  const flowText = (y: number, text: string, opts: { size?: number; lh?: number; color?: RGB; x?: number; width?: number; firstMark?: boolean } = {}): number => {
    const size = opts.size ?? BODY;
    const lh = opts.lh ?? LH;
    const color = opts.color ?? COLORS.foreground;
    const x = opts.x ?? SECTION_X;
    const width = opts.width ?? SECTION_TEXT_W;
    const paragraphs = clean(text).split(/\n{2,}/).map((p) => p.replace(/\n/g, " ").trim()).filter(Boolean);
    paragraphs.forEach((paragraph, index) => {
      font("normal", size, color);
      const lines = split(paragraph, width);
      if (index > 0 || opts.firstMark) y = mark(y);
      if (index > 0) y += 2;
      const need = Math.min(lines.length, 2) * lh;
      if (y + need > PAGE_BOTTOM) { doc.addPage(); y = MARGIN; }
      lines.forEach((line, i) => {
        if (i >= 2 && lines.length - i >= 2) y = mark(y);
        const tailAlone = i === lines.length - 2 && y + lh <= PAGE_BOTTOM && y + lh * 2 > PAGE_BOTTOM && lines.length >= 3;
        if (y + lh > PAGE_BOTTOM || tailAlone) { doc.addPage(); y = MARGIN; }
        font("normal", size, color);
        doc.text(line, x, y + size * 0.33);
        y += lh;
        skipNext = false;
      });
    });
    return y;
  };

  const subLabel = (y: number, text: string, minBody = LH * 2): number => {
    y = mark(y);
    if (y + 6 + minBody > PAGE_BOTTOM) { doc.addPage(); y = MARGIN; }
    font("bold", 10, COLORS.foreground);
    doc.text(text, SECTION_X, y + 3.4);
    return y + 6;
  };

  // ── Header band ──
  k.drawRoundedRect(doc, 0, 0, PAGE_WIDTH, 36, 0, COLORS.primary);
  const logoH = 14;
  const logoY = (36 - logoH) / 2;
  let textX = MARGIN;
  if (assets.logo) textX = MARGIN + k.drawBrandLogo(doc, assets.logo, MARGIN, logoY, clinic ? 40 : 14, logoH) + 3;
  let rightReserved = 0;
  if (assets.proLogo) rightReserved = k.drawBrandLogo(doc, assets.proLogo, PAGE_WIDTH - MARGIN - 28, logoY - 2, 28, logoH, "right") + 4;
  const headTitleW = PAGE_WIDTH - MARGIN - textX - Math.max(rightReserved, 6);
  font("bold", 20, palette.foreground as RGB);
  doc.text(k.truncateToWidth(doc, clinic && o.clinicName ? o.clinicName : "Aliv.iA", headTitleW), textX, logoY + 7.5);
  font("normal", 10.5, palette.foreground as RGB);
  doc.text(k.truncateToWidth(doc, T("Relatório de avaliação fisioterapêutica", "Physiotherapy assessment report", "Informe de evaluación fisioterapéutica"), headTitleW), textX, logoY + 14.5);
  font("normal", 7.5, palette.foreground as RGB);
  doc.text(`${T("Emitido em", "Issued on", "Emitido el")} ${shortDate(today)}`, PAGE_WIDTH - MARGIN, 32.5, { align: "right" });

  let y = 44;

  // ── Academic banner (student issuer) ──
  if (prof?.isStudent) {
    k.drawRoundedRect(doc, MARGIN, y, CONTENT_WIDTH, 9, 3, COLORS.accent, COLORS.accentDark);
    font("bold", 8.5, COLORS.accentDark);
    const who = [prof.name, prof.studentInstitution, prof.studentPeriod].filter(Boolean).join(" · ");
    doc.text(k.truncateToWidth(doc, `${T("Aliv.iA Acadêmico · Avaliação realizada por estudante", "Aliv.iA Academic · Assessment by student", "Aliv.iA Académico · Evaluación realizada por estudiante")} — ${who}`, CONTENT_WIDTH - 10), PAGE_WIDTH / 2, y + 5.9, { align: "center" });
    y += 13;
  }

  // ── Data strip: patient · assessment date · region · physiotherapist with council ──
  {
    const regionText = preventive
      ? T("Preventiva, sem dor atual", "Preventive, no current pain", "Preventiva, sin dolor actual")
      : regions.length === 0 ? "—"
      : regions.slice(0, 2).map((id) => sentenceCase(k.painRegionLabel(id, isPt))).join(", ") + (regions.length > 2 ? ` +${regions.length - 2}` : "");
    const cols: Array<{ label: string; value: string; extra?: string; w: number }> = [
      { label: T("Paciente", "Patient", "Paciente"), value: o.userName?.trim() || T("Paciente", "Patient", "Paciente"), w: 0 },
      { label: T("Data da avaliação", "Assessment date", "Fecha de evaluación"), value: shortDate(assessmentDay), w: 0 },
      { label: T("Região", "Region", "Región"), value: regionText, w: 0 },
      ...(prof?.name ? [{ label: prof.isStudent ? T("Estudante", "Student", "Estudiante") : T("Fisioterapeuta", "Physiotherapist", "Fisioterapeuta"), value: prof.name, extra: council || undefined, w: 0 }] : []),
    ];
    // Widths follow the text: the date and the physiotherapist get one line first, then patient and region.
    const textWidth = (text: string, weight: "normal" | "bold", size: number) => { doc.setFont("Inter", weight); doc.setFontSize(size); return doc.getTextWidth(text); };
    const natural = cols.map((col) => Math.max(textWidth(col.label.toUpperCase(), "normal", 7), textWidth(col.value, "bold", 10), col.extra ? textWidth(col.extra, "normal", 8.5) : 0) + 6);
    stripColumnWidths(natural, CONTENT_WIDTH, cols.length === 4 ? [1, 3, 0, 2] : [1, 0, 2]).forEach((w, i) => { cols[i].w = w; });
    let x = MARGIN;
    let maxH = 0;
    for (const col of cols) {
      font("normal", 7, COLORS.muted);
      doc.text(col.label.toUpperCase(), x, y + 2.5);
      font("bold", 10, COLORS.foreground);
      const lines = split(col.value, col.w - 3.5).slice(0, 3);
      lines.forEach((line, i) => doc.text(k.truncateToWidth(doc, line, col.w - 3), x, y + 7.6 + i * 4.4));
      let h = 7.6 + lines.length * 4.4;
      if (col.extra) {
        font("normal", 8.5, COLORS.foreground);
        doc.text(k.truncateToWidth(doc, col.extra, col.w - 3), x, y + h - 0.4);
        h += 4;
      }
      maxH = Math.max(maxH, h);
      x += col.w;
    }
    y += maxH;
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.3);
    doc.line(MARGIN, y, PAGE_WIDTH - MARGIN, y);
    y += 5;
  }

  // ── Preliminary clinical hypothesis ──
  const topText = senior ? seniorFront?.summary || T("Síntese dos dados funcionais registrados nesta avaliação.", "Summary of functional data recorded in this assessment.", "Síntesis de datos funcionales registrados en esta evaluación.") : hypothesis;
  if (topText) {
    // Saved without a hypothesis: the card states the classification, not a hypothesis.
    y = title(y, senior ? T("Síntese funcional", "Functional synthesis", "Síntesis funcional") : !reviewed && diagnosis.functionalOnly === true
      ? T("Classificação da avaliação", "Assessment classification", "Clasificación de la evaluación")
      : T("Hipótese clínica preliminar", "Preliminary clinical hypothesis", "Hipótesis clínica preliminar"), 20);
    doc.setFont("Inter", "bold");
    doc.setFontSize(11.5);
    const lines = split(k.sanitizePdfText(topText), CONTENT_WIDTH - 16);
    const cardH = 6.5 + lines.length * 5.2 + (reviewed && !senior ? 9.5 : 0) + 4;
    y = k.checkPage(doc, y, cardH);
    k.drawRoundedRect(doc, MARGIN, y, CONTENT_WIDTH, cardH, 4, COLORS.primaryLight, COLORS.primary);
    font("bold", 11.5, COLORS.primary);
    lines.forEach((line, i) => doc.text(line, MARGIN + 8, y + 6.5 + 3.6 + i * 5.2));
    if (reviewed && !senior) {
      const label = T("Revisada pelo fisioterapeuta", "Reviewed by the physiotherapist", "Revisada por el fisioterapeuta");
      doc.setFont("Inter", "bold");
      doc.setFontSize(8);
      const w = doc.getTextWidth(label) + 11;
      const py = y + 6.5 + lines.length * 5.2 + 2.5;
      k.drawRoundedRect(doc, MARGIN + 8, py, w, 6.5, 3.2, COLORS.white, COLORS.border);
      doc.setFillColor(...COLORS.primary);
      doc.circle(MARGIN + 11.4, py + 3.25, 0.9, "F");
      font("bold", 8, COLORS.primary);
      doc.text(label, MARGIN + 14, py + 4.3);
    }
    y += cardH + 3;
  }

  // ── Warning signs (only when present; same card as before) ──
  if (o.redFlags && o.redFlags.length > 0) y = k.renderRedFlagsCard(doc, y, o.redFlags, isPt, o.redFlagsDismissal) + 2;

  // ── Indicators: only what was measured ──
  const adm = buildAdmReport(anamnesis, lang);
  const painNote = anamnesis.painPattern ? k.translate?.(anamnesis.painPattern, isPt) : undefined;
  const indicators = seniorFront?.indicators || reportIndicators({ anamnesis, painScore: anamnesis.painScore, testResults: o.testResults, adm, lang, preventive, painNote: painNote && painNote !== anamnesis.painPattern ? painNote : undefined });
  if (indicators.length > 0) {
    y = title(y + 1, T("Indicadores da avaliação", "Assessment indicators", "Indicadores de la evaluación"), 28);
    const colsN = Math.max(3, indicators.length);
    const gap = 4;
    const cardW = (CONTENT_WIDTH - gap * (colsN - 1)) / colsN;
    const cardH = 25;
    y = k.checkPage(doc, y, cardH);
    indicators.forEach((ind, i) => {
      const x = MARGIN + i * (cardW + gap);
      k.drawRoundedRect(doc, x, y, cardW, cardH, 3, COLORS.background, COLORS.border);
      font("normal", 6.8, COLORS.muted);
      const labelLines = split(ind.label.toUpperCase(), cardW - 8).slice(0, 2);
      labelLines.forEach((line, j) => doc.text(line, x + 4, y + 5.2 + j * 3));
      const vy = y + 5.2 + labelLines.length * 3 + 6.2;
      font("bold", senior ? 13 : 17, COLORS.foreground);
      doc.text(ind.value, x + 4, vy);
      const vw = doc.getTextWidth(ind.value);
      if (ind.suffix) { font("bold", 9, COLORS.muted); doc.text(ind.suffix, x + 4 + vw + 0.6, vy); }
      if (ind.note) {
        font("normal", 7.6, COLORS.foreground);
        const noteLines = split(ind.note, cardW - 8).slice(0, labelLines.length > 1 ? 1 : 2);
        noteLines.forEach((line, j) => doc.text(k.truncateToWidth(doc, line, cardW - 7), x + 4, vy + 4.6 + j * 3.4));
      }
    });
    y += cardH + 4;
  }

  // 60+ is the primary clinical reading, before the general history and strength asymmetries.
  if (senior) y = k.renderSeniorSection(doc, mark(y), anamnesis, lang, o.patientSex, o.seniorPriorReport, "measures");

  // ── Summary (without restating the hypothesis) ──
  // Also against the stored hypothesis: a manual assessment keeps it as the first line of this text.
  const summary = dedupeSummary(dedupeSummary(clean(diagnosis.summary), String(diagnosis.hypothesis || "")), hypothesis);
  if (summary && !senior) {
    y = title(y + 1, T("Resumo", "Summary", "Resumen"), 14);
    y = flowText(y, summary) + 3;
  }

  // ── Pain map + VAS in full width, or preventive goals ──
  const objectives = fallbackImpressionObjectives(anamnesis.professionalPlan, diagnosis.clinicalImpression?.therapeuticObjectives);
  const objectivesH = objectives.length > 0 ? 15 : 0;
  // Manual assessments record regional scores without a mode: `reportPain` reads both origins.
  const pain = reportPain(anamnesis);
  const score: number | null = pain.score;
  const perRegion = pain.perRegion;
  if (preventive) {
    const goals = anamnesis.preventionGoals?.length ? preventionGoalLabels(anamnesis.preventionGoals, lang) : "";
    const details = String(anamnesis.preventionGoalDetails || "").trim();
    if (goals || details) {
      y = title(y + 1, T("Objetivos preventivos", "Preventive goals", "Objetivos preventivos"), 14);
      if (goals) y = flowText(y, goals) + 1.5;
      if (details) y = flowText(y, details) + 1.5;
      y += 3;
    }
  } else if (assets.painMap.length > 0 || score != null) {
    const views = assets.painMap;
    const viewLabel = (v: string) => isPt ? v : ({ Frontal: T("", "Front", "Frontal"), Posterior: T("", "Back", "Posterior"), "Lat. Esq.": T("", "Left side", "Lat. izq."), "Lat. Dir.": T("", "Right side", "Lat. der.") } as Record<string, string>)[v] || v;
    const regionLines = perRegion.slice(0, 6).map(([id, v]) => `${sentenceCase(k.painRegionLabel(id, isPt))}: ${reportNumber(v, lang)}/10`);
    const stacked = views.length !== 1 && score != null ? 21 + (perRegion.length > 0 ? 4 : 0) : 0;
    const room = PAGE_BOTTOM + 3 - (y + 11) - objectivesH;
    // Two views with little room left (a 60+ first page): the scale goes beside the views, as with one view,
    // so the map and its intensity stay together instead of the scale falling off the page.
    const sideH = 25 + regionLines.length * 4 + 6;
    const beside = views.length === 2 && score != null && room - 7 - stacked < 34 && room - 11 >= Math.max(34, sideH - 11);
    const below = beside ? 0 : stacked;
    // Title (11) + view label and gap + bar below + objectives must end on this page.
    const single1 = views.length === 1 || beside;
    const avail = room - (single1 ? 11 : 7) - below;
    const wanted = views.length > 0 ? (beside ? 48 : single1 ? 64 : 56) : 22;
    let mapH = Math.min(wanted, avail);
    if (views.length > 0 && mapH < 34) mapH = wanted; // not enough room left: the block moves to the next page
    y = title(y + 1, T("Mapa de dor e intensidade", "Pain map and intensity", "Mapa de dolor e intensidad"), (views.length > 0 ? (beside ? Math.max(mapH + 11, sideH) : mapH + 6) : 22) + below);
    const top = y;
    const mapW = mapH * (200 / 440);
    const drawView = (img: { view: string; dataUrl: string }, x: number) => {
      try { doc.addImage(img.dataUrl, "PNG", x, top, mapW, mapH, undefined, "FAST"); } catch { /* image skipped */ }
      font("normal", 7, COLORS.muted);
      doc.text(viewLabel(img.view), x + mapW / 2, top + mapH + 3.6, { align: "center" });
    };
    if (single1) {
      const boxW = 62;
      k.drawRoundedRect(doc, MARGIN, top - 2, boxW, mapH + 9, 3, COLORS.white, COLORS.border);
      const gap = 6;
      let vx = MARGIN + (boxW - (views.length * mapW + (views.length - 1) * gap)) / 2;
      for (const img of views) { drawView(img, vx); vx += mapW + gap; }
      if (score != null) {
        const bx = MARGIN + boxW + 10;
        const bw = CONTENT_WIDTH - boxW - 12;
        const blockH = 25 + regionLines.length * 4;
        let by = top + Math.max(0, (mapH + 5 - blockH) / 2);
        by = k.renderVasBar(doc, bx, by, bw, 8, score, T("Intensidade da dor (EVA)", "Pain intensity (VAS)", "Intensidad del dolor (EVA)"), isPt);
        font("normal", 8, COLORS.foreground);
        regionLines.forEach((line, i) => doc.text(line, bx, by + i * 4));
      }
      y = top + Math.max(mapH + 11, score != null ? 25 + regionLines.length * 4 + 4 : 0);
    } else {
      if (views.length > 1) {
        const gap = views.length > 2 ? 10 : 18;
        const total = views.length * mapW + (views.length - 1) * gap;
        let x = MARGIN + (CONTENT_WIDTH - total) / 2;
        for (const img of views) { drawView(img, x); x += mapW + gap; }
        y = top + mapH + 7;
      }
      if (score != null) {
        if (y + 21 > PAGE_BOTTOM + 2) { doc.addPage(); y = MARGIN; }
        y = k.renderVasBar(doc, MARGIN + 2, y, CONTENT_WIDTH - 4, 8, score, undefined, isPt);
        if (regionLines.length > 0) {
          font("normal", 8, COLORS.foreground);
          doc.text(k.truncateToWidth(doc, `${T("EVA por região", "VAS per region", "EVA por región")}: ${regionLines.join("  ·  ")}`, CONTENT_WIDTH - 4), MARGIN + 2, y - 1.5);
          y += 2.5;
        }
      }
    }
  }

  // ── Therapeutic objectives (pills) ──
  if (objectives.length > 0) {
    if (y + 15 > PAGE_BOTTOM + 3) { doc.addPage(); y = MARGIN; }
    font("bold", 10, COLORS.foreground);
    doc.text(T("Objetivos terapêuticos", "Therapeutic objectives", "Objetivos terapéuticos"), MARGIN, y + 3.4);
    y += 7;
    let x = MARGIN;
    for (const objective of objectives) {
      doc.setFont("Inter", "bold");
      doc.setFontSize(8.5);
      const w = doc.getTextWidth(objective) + 9;
      if (x + w > MARGIN + CONTENT_WIDTH && x > MARGIN) { x = MARGIN; y += 9; }
      k.drawRoundedRect(doc, x, y, w, 7, 3.5, COLORS.primaryLight, COLORS.primary);
      font("bold", 8.5, COLORS.primary);
      doc.text(objective, x + 4.5, y + 4.7);
      x += w + 3;
    }
    y += 11;
  }

  // ── The anamnesis opens page 2 (or follows on when page 1 already overflowed) ──
  if (doc.getNumberOfPages() === 1) { doc.addPage(); y = MARGIN; } else { y += 4; }

  const age = assessmentAge(anamnesis.birthDate || anamnesis.patientSnapshot?.birthDate, assessmentDay.toISOString());
  const fields: Array<{ label: string; value: string; key?: string }> = k.buildAnamnesisFields(anamnesis, isPt, lang)
    .filter((f: { key?: string }) => f.key !== "customComplaint")
    .map((f: { label: string; value: string; key?: string }) => ({
      ...f,
      label: sentenceCase(f.label),
      value: f.key === "painDuration"
        ? `${f.value}${T(", na data da avaliação", ", on the assessment date", ", en la fecha de evaluación")}`
        : tidyTypedText(f.value.split(", ").map((v) => sentenceCase(reportOptionLabel(v))).join(", ")),
    }));
  if (age != null) {
    const i = fields.findIndex(f => /faixa etária|age range|rango de edad/i.test(f.label));
    const ageField = { label: T("Idade na avaliação", "Age at assessment", "Edad en la evaluación"), value: `${age} ${T("anos", "years", "años")}` };
    if (i >= 0) fields.splice(i, 1, ageField); else fields.push(ageField);
  }
  const patientAccount = [anamnesis.customComplaint !== anamnesis.chiefComplaint ? anamnesis.customComplaint : "", anamnesis.source === "manual" ? "" : anamnesis.history]
    .map((t) => String(t || "").trim()).filter(Boolean).join("\n\n");
  const clinicalHistory = anamnesis.source === "manual" ? String(anamnesis.history || "").trim() : "";
  const exams = String(anamnesis.complementaryExams || "").trim();
  if (fields.length > 0 || patientAccount || clinicalHistory || exams) {
    y = title(y, T("Anamnese", "Anamnesis", "Anamnesis"), 20);
    const labelW = 50;
    for (const field of fields) {
      font("normal", BODY, COLORS.foreground);
      const valueLines = split(field.value, SECTION_TEXT_W - labelW);
      font("normal", 8.5, COLORS.muted);
      const labelLines = split(field.label, labelW - 4);
      const rowH = Math.max(valueLines.length, labelLines.length) * LH + 1.8;
      y = k.checkPage(doc, y, rowH);
      font("normal", 8.5, COLORS.muted);
      labelLines.forEach((line, i) => doc.text(line, SECTION_X, y + 3.2 + i * LH));
      font("normal", BODY, COLORS.foreground);
      valueLines.forEach((line, i) => doc.text(line, SECTION_X + labelW, y + 3.2 + i * LH));
      y += rowH;
    }
    if (patientAccount) {
      y += 3;
      y = k.checkPage(doc, y, 16);
      font("normal", 7, COLORS.muted);
      doc.text(T("RELATO DO PACIENTE", "PATIENT'S ACCOUNT", "RELATO DEL PACIENTE"), SECTION_X + 4, y + 2.6);
      const start = y;
      const page = doc.getNumberOfPages();
      y = flowText(y + 5, patientAccount, { x: SECTION_X + 4, width: SECTION_TEXT_W - 4 });
      if (doc.getNumberOfPages() === page) {
        doc.setDrawColor(...COLORS.border);
        doc.setLineWidth(0.8);
        doc.line(SECTION_X, start, SECTION_X, y);
      }
      y += 1;
    }
    if (clinicalHistory) { y = subLabel(y + 3, T("História clínica", "Clinical history", "Historia clínica")); y = flowText(y, clinicalHistory); }
    if (exams) { y = subLabel(y + 3, T("Exames complementares", "Complementary exams", "Exámenes complementarios")); y = flowText(y, exams); }
    y += 2.5;
  }

  // A mark is set only where content is sure to follow: an empty unit must never become the anchor.
  y = k.renderRedFlagsAuditTable(doc, y, o.redFlagAnswers, o.redFlagsAnsweredAt, isPt);
  y = k.renderPainMechanismBlock(doc, y, diagnosis.pain_mechanism ?? o.painMechanism, o.painExtent ?? null, isPt);

  // ── Physical exam findings ──
  // Tests and exam text come first and need no subtitle: the section title already names them.
  const findings: Array<[string, string]> = ([
    ["", withLaslettText(gripFacts(anamnesis.strengthTable).length ? String(anamnesis.functionalTests || "").split("\n").filter(line => !/^\s*preens[aã]o.*\d.*\/.*\d/i.test(line)).join("\n") : anamnesis.functionalTests, (anamnesis as any).laslettCluster, lang)],
    [T("Observações do fisioterapeuta", "Physiotherapist's observations", "Observaciones del fisioterapeuta"), anamnesis.additionalClinicalNotes],
    [T("Conteúdo da avaliação externa", "External assessment content", "Contenido de la evaluación externa"), anamnesis.additionalExternalInfo],
  ] as Array<[string, unknown]>).map(([l, v]) => [l, typeof v === "string" ? v.trim() : ""] as [string, string]).filter(([, v]) => v);
  if (findings.length > 0) {
    y = title(y, T("Achados do exame físico", "Physical exam findings", "Hallazgos del examen físico"), 16);
    for (const [label, text] of findings) { if (label) y = subLabel(y, label); y = flowText(y, text) + 3; }
  }

  // ── Questionnaires ──
  const testItems: any[] = Array.isArray(o.testResults) ? o.testResults : o.testResults && Object.keys(o.testResults as object).length > 0 ? [o.testResults] : [];
  const questionnaireItems = testItems.filter((t) => t && t.questionnaireId && t.percentageScore != null);
  if (questionnaireItems.length > 0) {
    y = title(y, T("Questionários", "Questionnaires", "Cuestionarios"), 30);
    const severityColor = (sev: string): RGB => sev === "minimal" ? COLORS.green : sev === "mild" ? [60, 130, 200] : sev === "moderate" ? COLORS.yellow : sev === "severe" ? COLORS.red : COLORS.foreground;
    questionnaireItems.forEach((q, index) => {
      const def = questionnaires.find((d) => d.id === q.questionnaireId);
      const fullName = def ? (isPt ? def.fullName_pt : def.fullName_en) : "";
      const interpretation = String((isPt ? q.interpretation_pt : q.interpretation_en) || "").trim();
      const subs: Array<[string, number]> = q.subscaleScores && typeof q.subscaleScores === "object"
        ? (Object.entries(q.subscaleScores) as Array<[string, unknown]>).filter(([, v]) => typeof v === "number").map(([key, v]) => [def?.subscaleLabels?.[key] ? sentenceCase(isPt ? def.subscaleLabels[key].pt : def.subscaleLabels[key].en) : key, v as number])
        : [];
      const perRow = 3;
      const subRows = subs.length > 1 ? Math.ceil(subs.length / perRow) : 0;
      doc.setFont("Inter", "bold"); doc.setFontSize(9);
      const interpLines = interpretation ? split(interpretation, CONTENT_WIDTH - 44) : [];
      const cardH = 6 + 5 + interpLines.length * 4.2 + (subRows ? 3 + subRows * 9.5 : 0) + (def ? 5.5 : 0) + 4.5;
      if (index > 0) y = mark(y);
      y = k.checkPage(doc, y, cardH + 2);
      k.drawRoundedRect(doc, MARGIN, y, CONTENT_WIDTH, cardH, 3, COLORS.white, COLORS.border);
      const color = severityColor(q.severity);
      font("bold", 16, color);
      doc.text(`${Math.round(Number(q.percentageScore))}%`, MARGIN + CONTENT_WIDTH - 6, y + 10, { align: "right" });
      font("bold", 10.5, COLORS.foreground);
      const name = String(q.questionnaireName || q.questionnaireId).trim();
      doc.text(name, MARGIN + 6, y + 8);
      if (fullName) {
        const nameW = doc.getTextWidth(name);
        font("normal", 8.5, COLORS.muted);
        doc.text(k.truncateToWidth(doc, `· ${sentenceCase(fullName)}`, CONTENT_WIDTH - 44 - nameW), MARGIN + 6 + nameW + 1.8, y + 8);
      }
      let cy = y + 11;
      if (interpLines.length > 0) {
        font("bold", 9, color);
        interpLines.forEach((line, i) => doc.text(line, MARGIN + 6, cy + 3 + i * 4.2));
        cy += interpLines.length * 4.2;
      }
      if (subRows) {
        cy += 3;
        const colW = (CONTENT_WIDTH - 12 - (perRow - 1) * 6) / perRow;
        subs.forEach(([label, pct], i) => {
          const x = MARGIN + 6 + (i % perRow) * (colW + 6);
          const yy = cy + Math.floor(i / perRow) * 9.5;
          font("normal", 8.5, COLORS.foreground);
          const text = k.truncateToWidth(doc, label, colW - 12);
          doc.text(text, x, yy + 3);
          const tw = doc.getTextWidth(text);
          font("bold", 8.5, COLORS.foreground);
          doc.text(`${Math.round(pct)}%`, x + tw + 1.5, yy + 3);
          k.drawRoundedRect(doc, x, yy + 5, colW, 1.6, 0.8, [240, 236, 230]);
          const fill = Math.max(0, Math.min(100, pct)) / 100 * colW;
          if (fill > 1.6) k.drawRoundedRect(doc, x, yy + 5, fill, 1.6, 0.8, COLORS.yellow);
        });
        cy += subRows * 9.5;
      }
      if (def) {
        font("normal", 7.5, COLORS.muted);
        doc.text(def.scoringDirection === "higher_better"
          ? T("100% = melhor · 0% = pior", "100% = best · 0% = worst", "100% = mejor · 0% = peor")
          : T("0% = sem incapacidade · 100% = incapacidade máxima", "0% = no disability · 100% = maximum disability", "0% = sin discapacidad · 100% = discapacidad máxima"), MARGIN + 6, cy + 4.5);
      }
      y += cardH + 4;
    });
    y -= 1;
  }
  const otherTests = testItems.filter((t) => t && !t.questionnaireId);
  if (otherTests.length > 0) y = k.renderTestResultsSection(doc, y, otherTests, isPt, lang);
  if (Array.isArray(anamnesis.specialtyResults) && anamnesis.specialtyResults.length > 0) y = k.renderSpecialtyResultsSection(doc, y, anamnesis.specialtyResults, isPt);

  // ── Mobility: one adaptive table ──
  if (adm.rows.length > 0) {
    y = title(y, T("Mobilidade articular (ADM)", "Joint mobility (ROM)", "Movilidad articular (ADM)"), 26);
    const X = MARGIN;
    const W = CONTENT_WIDTH;
    const sideL = T("ESQ.", "LEFT", "IZQ.");
    const sideR = T("DIR.", "RIGHT", "DER.");
    const single = T("medida única", "single measurement", "medida única");
    const headText = (text: string, x: number, yy: number, align: "left" | "center" | "right" = "center") => {
      font("bold", 7.2, COLORS.primary);
      doc.text(text, x, yy, { align });
    };
    const rowLine = (yy: number) => { doc.setDrawColor(...COLORS.border); doc.setLineWidth(0.2); doc.line(X, yy, X + W, yy); };
    const value = (text: string, x: number, yy: number, bold = false) => {
      font(bold ? "bold" : "normal", BODY, COLORS.foreground);
      doc.text(text || "—", x, yy, { align: "center" });
    };

    if (!adm.hasFollowUp) {
      const sideW = 30, diffW = 46, moveW = W - sideW * 2 - diffW;
      const xL = X + moveW, xR = xL + sideW, xD = xR + sideW;
      const header = (yy: number) => {
        k.drawRoundedRect(doc, X, yy, W, 8, 1.5, COLORS.primaryLight);
        headText(T("MOVIMENTO", "MOVEMENT", "MOVIMIENTO"), X + 4, yy + 5.2, "left");
        headText(sideL, xL + sideW / 2, yy + 5.2);
        headText(sideR, xR + sideW / 2, yy + 5.2);
        headText(T("DIFERENÇA", "DIFFERENCE", "DIFERENCIA"), xD + diffW - 4, yy + 5.2, "right");
        return yy + 8;
      };
      y = header(y);
      for (const row of adm.rows) {
        font("normal", BODY, COLORS.foreground);
        const lines = split(row.label, moveW - 8);
        const rowH = Math.max(8, lines.length * LH + 3.6);
        const m = markRow(y); y = m.y;
        if (m.broke || y + rowH > PAGE_BOTTOM) { if (!m.broke) { doc.addPage(); y = MARGIN; } y = header(y); }
        font("normal", BODY, COLORS.foreground);
        lines.forEach((line, i) => doc.text(line, X + 4, y + 5.2 + i * LH));
        const base = row.base;
        if (row.single) value(`${base?.singleText || "—"} · ${single}`, xL + sideW, y + 5.2, true);
        else { value(base?.leftText || "", xL + sideW / 2, y + 5.2); value(base?.rightText || "", xR + sideW / 2, y + 5.2); }
        const diff = !row.single && row.difference != null
          ? reportMeasure(row.difference, row.unit, lang) || "—"
          : "—";
        font("normal", BODY, COLORS.foreground);
        doc.text(diff, xD + diffW - 4, y + 5.2, { align: "right" });
        y += rowH;
        rowLine(y);
      }
      y += 3;
      font("normal", 7.5, COLORS.muted);
      doc.text(T("Diferença entre os lados na unidade da medida.", "Difference between sides in the unit of the measure.", "Diferencia entre lados en la unidad de la medida."), SECTION_X, y + 1.5);
      y += 5;
    } else {
      const moveW = 44, bW = 19, lLW = 21, lRW = 29, aW = W - moveW - bW * 2 - lLW - lRW;
      const xBL = X + moveW, xBR = xBL + bW, xLL = xBR + bW, xLR = xLL + lLW, xA = xLR + lRW;
      const baseLabel = `${T("AVALIAÇÃO", "ASSESSMENT", "EVALUACIÓN")} · ${shortDate(assessmentDay).slice(0, 5)}`;
      const lastLabel = `${T("ÚLTIMA REAFERIÇÃO", "LATEST RE-MEASUREMENT", "ÚLTIMA MEDICIÓN")}${adm.lastDay ? ` · ${dayMonth(adm.lastDay)}` : ""}`;
      const header = (yy: number) => {
        k.drawRoundedRect(doc, X, yy, W, 14, 1.5, COLORS.primaryLight);
        doc.setDrawColor(...COLORS.white);
        doc.setLineWidth(0.8);
        [xBL, xLL, xA].forEach((x) => doc.line(x, yy, x, yy + 14));
        headText(baseLabel, xBL + bW, yy + 5);
        headText(lastLabel, xLL + (lLW + lRW) / 2, yy + 5);
        headText(T("MOVIMENTO", "MOVEMENT", "MOVIMIENTO"), X + 4, yy + 11, "left");
        headText(sideL, xBL + bW / 2, yy + 11);
        headText(sideR, xBR + bW / 2, yy + 11);
        headText(sideL, xLL + lLW / 2, yy + 11);
        headText(sideR, xLR + lRW / 2, yy + 11);
        headText(T("DIFERENÇA ATUAL", "CURRENT DIFFERENCE", "DIFERENCIA ACTUAL"), X + W - 4, yy + 11, "right");
        return yy + 14;
      };
      /** Value with the gain of the affected side beside it, centred in its cell. */
      const withGain = (text: string, gain: string, cx: number, yy: number) => {
        doc.setFont("Inter", "bold"); doc.setFontSize(BODY);
        const tw = doc.getTextWidth(text || "—");
        doc.setFontSize(8.5);
        const gw = gain ? doc.getTextWidth(gain) + 1.4 : 0;
        const x0 = cx - (tw + gw) / 2;
        font("bold", BODY, COLORS.foreground);
        doc.text(text || "—", x0, yy);
        if (gain) { font("bold", 8.5, COLORS.primary); doc.text(gain, x0 + tw + 1.4, yy); }
      };
      y = header(y);
      const drawRow = (row: AdmReportRow) => {
        font("normal", BODY, COLORS.foreground);
        const lines = split(row.label, moveW - 6);
        const dated = !adm.lastDay && row.last ? `${T("reaferido em", "re-measured on", "medido el")} ${dayMonth(row.last.day)}` : "";
        const rowH = Math.max(9, lines.length * LH + (dated ? 3.4 : 0) + 4.2);
        const m = markRow(y); y = m.y;
        if (m.broke || y + rowH > PAGE_BOTTOM) { if (!m.broke) { doc.addPage(); y = MARGIN; } y = header(y); }
        const ty = y + 5.6;
        font("normal", BODY, COLORS.foreground);
        lines.forEach((line, i) => doc.text(line, X + 4, ty + i * LH));
        if (dated) { font("normal", 7, COLORS.muted); doc.text(dated, X + 4, ty + lines.length * LH - 0.6); }
        const gain = row.gain != null ? reportSigned(row.gain, row.unit, lang) : "";
        if (row.single) {
          value(row.base ? `${row.base.singleText || "—"} · ${single}` : "—", xBL + bW, ty);
          if (row.last) withGain(row.last.singleText, gain, xLL + (lLW + lRW) / 2, ty); else value("—", xLL + (lLW + lRW) / 2, ty);
        } else {
          value(row.base?.leftText || "", xBL + bW / 2, ty);
          value(row.base?.rightText || "", xBR + bW / 2, ty);
          if (!row.last) { value("—", xLL + lLW / 2, ty); value("—", xLR + lRW / 2, ty); }
          else {
            if (row.affected === "left") withGain(row.last.leftText, gain, xLL + lLW / 2, ty); else value(row.last.leftText, xLL + lLW / 2, ty);
            if (row.affected === "right") withGain(row.last.rightText, gain, xLR + lRW / 2, ty); else value(row.last.rightText, xLR + lRW / 2, ty);
          }
        }
        const diffNow = currentDifference(row);
        const now = diffNow != null ? reportMeasure(diffNow, row.unit, lang) || "—" : "—";
        const was = row.last && row.difference != null && diffNow != null ? ` (${T("era", "was", "era")} ${reportMeasure(row.difference, row.unit, lang)})` : "";
        doc.setFont("Inter", "normal"); doc.setFontSize(8.5);
        const ww = was ? doc.getTextWidth(was) : 0;
        if (was) { font("normal", 8.5, COLORS.muted); doc.text(was, X + W - 4, ty, { align: "right" }); }
        font("normal", BODY, COLORS.foreground);
        doc.text(now, X + W - 4 - ww, ty, { align: "right" });
        void aW; void xA;
        y += rowH;
        rowLine(y);
      };
      adm.rows.forEach(drawRow);
      y += 3;
      const notes = [
        T("Diferença entre os lados na unidade da medida. Ganho calculado sobre a medida da avaliação.", "Difference between sides in the unit of the measure. Gain computed over the assessment-day reading.", "Diferencia entre lados en la unidad de la medida. Ganancia calculada sobre la medida de la evaluación."),
        adm.carried ? T("Lado não reaferido: a diferença atual usa a medida da avaliação desse lado.", "Side not measured again: the current difference uses its assessment-day reading.", "Lado no medido de nuevo: la diferencia actual usa la medida de la evaluación de ese lado.") : "",
        adm.followUpCount > 1 ? T(`${adm.followUpCount} reaferições registradas no prontuário.`, `${adm.followUpCount} re-measurements on record.`, `${adm.followUpCount} nuevas mediciones registradas en la historia clínica.`) : "",
      ].filter(Boolean);
      for (const note of notes) {
        font("normal", 7.5, COLORS.muted);
        for (const line of split(note, SECTION_TEXT_W)) {
          y = k.checkPage(doc, y, 4);
          font("normal", 7.5, COLORS.muted);
          doc.text(line, SECTION_X, y + 1.5);
          y += 3.4;
        }
      }
      y += 1.5;
    }
    // Shoulder total rotation arc: derived from the two rotation rows above, printed only when it can be computed.
    const trom = adm.trom;
    if (trom.base || trom.current) {
      const text = (t: NonNullable<typeof trom.base>) => (t.status === "ok" ? tromLine(t, lang) : tromAmbiguous(lang));
      const items: string[] = trom.current && trom.base
        ? [`${T("Na avaliação", "At the assessment", "En la evaluación")}: ${text(trom.base)}`, `${T("Última reaferição", "Latest re-measurement", "Última medición")}: ${text(trom.current)}`]
        : [text((trom.current || trom.base)!)];
      font("normal", BODY, COLORS.foreground);
      const lines = items.flatMap((item) => split(item, SECTION_TEXT_W));
      y = k.checkPage(doc, y, 6 + lines.length * LH + 5);
      font("bold", BODY, COLORS.foreground);
      doc.text(tromTitle(lang), SECTION_X, y + 3);
      y += 6;
      for (const line of lines) { font("normal", BODY, COLORS.foreground); doc.text(line, SECTION_X, y + 2); y += LH; }
      font("normal", 7.5, COLORS.muted);
      doc.text(T("Soma da rotação externa e interna de cada lado, em graus inteiros. Leitura descritiva.", "Sum of external and internal rotation of each side, in whole degrees. Descriptive reading.", "Suma de la rotación externa e interna de cada lado, en grados enteros. Lectura descriptiva."), SECTION_X, y + 2.5);
      y += 6.5;
    }
  }

  // ── Spine exam and strength ──
  y = k.renderSpineBiomechanicsSection(doc, y, anamnesis.spineBiomechanics, lang);
  const strengthRows: any[] = Array.isArray(anamnesis.strengthTable) ? anamnesis.strengthTable : [];
  if (strengthRows.some((r) => String(r?.movement || "").trim() || r?.leftValue || r?.rightValue)) y = withDecimalComma(() => k.renderStrengthTableSection(doc, mark(y), strengthRows, isPt, lang));
  y = k.renderMeasurementFollowUpSection(doc, y, assessmentFollowUp(anamnesis, STRENGTH_KIND, readStrengthRow), "strength", lang);

  // ── Clinical impression: plain text that breaks between paragraphs, optional short subtitles ──
  if (senior) y = k.renderSeniorSection(doc, mark(y), anamnesis, lang, o.patientSex, o.seniorPriorReport, "domains");
  // Preserve the clinician's hypothesis; the functional page-one summary never replaces this saved text.
  if (senior && hypothesis && !diagnosis.functionalOnly) {
    y = title(y, T("Hipótese registrada pelo fisioterapeuta", "Hypothesis recorded by the physiotherapist", "Hipótesis registrada por el fisioterapeuta"), 12);
    y = flowText(y, hypothesis) + 2;
  }
  const impression = diagnosis.clinicalImpression;
  const sections: Array<{ titulo: string; texto: string }> = Array.isArray(impression?.sections)
    ? impression.sections.filter((s: { titulo?: string; texto?: string }) => s && typeof s.texto === "string" && s.texto.trim()).map((s: { titulo?: string; texto: string }) => ({ titulo: String(s.titulo || "").trim(), texto: s.texto }))
    : [];
  if (sections.length > 0 || impression?.overview) {
    y = title(y, T("Impressão clínica", "Clinical impression", "Impresión clínica"), 16);
    if (sections.length > 0) {
      for (const section of sections) {
        if (section.titulo) y = subLabel(y, section.titulo);
        y = flowText(y, section.texto, { firstMark: !section.titulo && section !== sections[0] }) + 3;
      }
    } else {
      y = flowText(y, impression.overview) + 3;
    }
  }

  // ── Reasoning behind the hypothesis and differentials ──
  const explanation = clean(diagnosis.explanation);
  const reasoning = clean(diagnosis.reasoning);
  if (explanation || reasoning) {
    y = title(y, T("Raciocínio clínico", "Clinical reasoning", "Razonamiento clínico"), 16);
    if (explanation) { y = subLabel(y, T("O que está acontecendo", "What is happening", "Qué está ocurriendo")); y = flowText(y, explanation) + 3; }
    if (reasoning) { if (explanation) y = subLabel(y, T("Fundamentação", "Rationale", "Fundamentación")); y = flowText(y, reasoning) + 3; }
  }
  const differential = diagnosis.differentialDiagnosis;
  const hasDifferential = !!differential?.includeInPdf && (differential?.differentials || []).some((d: { hypothesis?: string }) => d?.hypothesis);
  y = k.renderDifferentialBlock(doc, hasDifferential ? mark(y) : y, differential, isPt);

  // ── Plan, notes and addenda ──
  if (hasProfessionalPlan(anamnesis.professionalPlan)) {
    const p = readProfessionalPlan(anamnesis.professionalPlan);
    y = title(y, T("Plano", "Plan", "Plan"), 15);
    const phase = stepsStepDef(p.phase)?.technical[lang];
    if (phase) y = flowText(y, `${T("Fase", "Phase", "Fase")}: ${phase}`) + 1;
    // O valor ao lado do teste é lido do campo medido agora, nunca de um texto guardado.
    const goalCtx = { lang, testResults: o.testResults, painScore: anamnesis.painScore, patientSex: o.patientSex } as const;
    p.goals.forEach((g, i) => { y = flowText(y, `${i + 1}. ${goalLine(g, anamnesis, goalCtx)}`) + 1; });
    if (p.referrals) y = flowText(y, `${T("Encaminhamentos", "Referrals", "Derivaciones")}: ${p.referrals}`) + 1;
    if (p.reassessDate) y = flowText(y, `${T("Reavaliação", "Reassessment", "Reevaluación")}: ${shortDate(new Date(`${p.reassessDate}T12:00:00`))}`) + 2;
  }
  if (o.treatmentPlan) y = await k.renderTreatmentPlanSection(doc, mark(y), o.treatmentPlan, lang, prof, mark);
  y = k.renderNotesAndAddenda(doc, o.professionalNotes ? mark(y) : y, o.professionalNotes, o.addenda, lang, mark);

  // ── Closing: term + signature kept together and tied to the last content ──
  const student = !!prof?.isStudent;
  const termText = student
    ? T("Documento de caráter exclusivamente acadêmico, sem valor profissional. As informações deste relatório não substituem uma consulta fisioterapêutica. Se necessário, busque orientação de um fisioterapeuta formado e habilitado.",
        "Document of exclusively academic nature, with no professional value. The information in this report does not replace a physiotherapy consultation. If needed, seek guidance from a qualified physiotherapist.",
        "Documento de carácter exclusivamente académico, sin valor profesional. La información de este informe no sustituye una consulta de fisioterapia. Si es necesario, busque la orientación de un fisioterapeuta titulado y habilitado.")
    : professionalReportTerm(reviewed, lang);
  const termOpts = student
    ? { fill: [255, 251, 235] as RGB, stroke: COLORS.yellow, padX: 6, padY: 4.5, bottomSafety: 1, body: { font: "Inter", weight: "normal", size: 8, lineHeight: 3.8, textColor: COLORS.yellow }, label: { text: T("AVISO ACADÊMICO", "ACADEMIC NOTICE", "AVISO ACADÉMICO"), color: COLORS.yellow, size: 8 } }
    : { fill: [247, 246, 243] as RGB, stroke: COLORS.border, padX: 6, padY: 4.5, bottomSafety: 1, body: { font: "Inter", weight: "normal", size: 8, lineHeight: 3.8, textColor: COLORS.muted } };
  const termH = k.measureTextCardHeight(doc, termText, termOpts) + 2;
  const sig = assets.signature;
  const credential = student ? ["Aliv.iA Acadêmico", prof?.studentInstitution, prof?.studentPeriod].filter(Boolean).join(" · ") : council;
  const signatureH = prof?.name ? 6 + (sig ? sig.h + 1 : 9) + 4.6 + (credential ? 4.2 : 0) + 4.2 + 1 : 0;
  const closingH = 5 + termH + signatureH;
  const SAFE_BOTTOM = 277;
  if (y + closingH > SAFE_BOTTOM) {
    const anchored = lastMark.idx > 0 && lastMark.page === doc.getNumberOfPages() && lastMark.y > MARGIN + 2;
    if (forceAt < 0 && anchored) return { doc, retryAt: lastMark.idx };
    doc.addPage();
    y = MARGIN;
  } else {
    y += 5;
  }
  y = k.drawTextCard(doc, y, termText, termOpts);
  if (prof?.name) {
    y += 4;
    if (sig) {
      try { doc.addImage(sig.dataUrl, "PNG", (PAGE_WIDTH - sig.w) / 2, y, sig.w, sig.h, undefined, "FAST"); } catch { /* text-only block */ }
      y += sig.h + 1;
    } else {
      y += 9;
    }
    doc.setDrawColor(...COLORS.muted);
    doc.setLineWidth(0.4);
    doc.line((PAGE_WIDTH - 80) / 2, y, (PAGE_WIDTH + 80) / 2, y);
    y += 4.6;
    font("bold", 9.5, COLORS.foreground);
    doc.text(k.truncateToWidth(doc, prof.name, CONTENT_WIDTH - 4), PAGE_WIDTH / 2, y, { align: "center" });
    if (credential) {
      y += 4.2;
      font("normal", 8.5, COLORS.foreground);
      doc.text(k.truncateToWidth(doc, credential, CONTENT_WIDTH - 4), PAGE_WIDTH / 2, y, { align: "center" });
    }
    y += 4.2;
    font("normal", 8, COLORS.muted);
    const longDate = today.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
    doc.text(prof.city?.trim() ? `${prof.city.trim()}, ${longDate}` : `${T("Emitido em", "Issued on", "Emitido el")} ${shortDate(today)}`, PAGE_WIDTH / 2, y, { align: "center" });
  }

  // ── Footer on every page ──
  const total = doc.getNumberOfPages();
  const footer = reportFooterLabel(o, lang);
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(...COLORS.primary);
    doc.setLineWidth(0.6);
    doc.line(MARGIN, 284, PAGE_WIDTH - MARGIN, 284);
    let rightX = PAGE_WIDTH - MARGIN;
    if (assets.proLogo) rightX -= k.drawBrandLogo(doc, assets.proLogo, PAGE_WIDTH - MARGIN - 18, 285.5, 18, 7, "right") + 3;
    font("normal", 7.5, COLORS.muted);
    doc.text(`${i}/${total}`, rightX, 289.5, { align: "right" });
    doc.text(k.truncateToWidth(doc, footer, rightX - MARGIN - 14), MARGIN, 289.5);
  }
  return { doc };
}
