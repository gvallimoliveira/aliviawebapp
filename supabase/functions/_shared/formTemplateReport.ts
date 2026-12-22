// Issued report of a form template: which answers go into which block, in which order and with which
// identity is data stored with the template (schema.report). This module knows block STYLES only and
// carries no title, label or sentence of any stored form. Pure; shared by the editor, the PDF and the
// drafting function, so the three never disagree about what a block contains.
import { fieldEntry, formatDay, type FieldEntry, type TemplateContext, type TemplateField, type TemplateResponses, type TemplateSchema } from "./formTemplate.ts";

export type ReportBlockStyle = "prose" | "bullets" | "numbered";
export type ReportFontRole = "identity" | "issuer" | "heading" | "body" | "bold";
export interface ReportBlockDef {
  id: string;
  /** Printed once above the first visible block of a run sharing the same heading. */
  heading?: string;
  /** Bold lead-in printed inline before the text. */
  lead?: string;
  sections?: string[];
  fields?: string[];
  style?: ReportBlockStyle;
  /** Fixed sentence printed before the content. */
  fixed?: string;
  /** Default text when no field feeds the block; accepts the placeholders of `fillPlaceholders`. */
  template?: string;
  /** Written by the professional alone: never sent to the drafting function. */
  manual?: boolean;
  /** The report is not issued while this block has no text. */
  required?: boolean;
}
export interface ReportLayout {
  title: string;
  /** Lines printed at the top of the first page. */
  identity: string[];
  /** Line under the issuer's name; "{conselho}" receives the issuer's own council registration. */
  issuerLine: string;
  theme: { primary: string; accent: string; fonts: Partial<Record<ReportFontRole, string>> };
  blocks: ReportBlockDef[];
  /** Writing-style reference for the drafting function. */
  style: string;
}
export interface ReportBlockState { text?: string; hidden?: boolean }
export interface ReportState { blocks?: Record<string, ReportBlockState> }
export interface ReportBlock {
  def: ReportBlockDef;
  /** Text built from the answers alone, by fixed rules. */
  source: string;
  /** What is printed: the professional's text when there is one, else `source`. */
  text: string;
  edited: boolean;
  hidden: boolean;
  /** Shown in the document: has text and was not hidden. */
  printed: boolean;
}
export interface ReportPlaceholders { patientName?: string; sex?: string; assessmentDate?: string; lang?: string }

const HEX = /^#[0-9a-f]{6}$/i;
const str = (v: unknown, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x) : undefined);

/** Null when the template has no usable report layout: the feature stays off for it. */
export function readReportLayout(schema: TemplateSchema | null | undefined): ReportLayout | null {
  const raw = schema?.report as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.blocks)) return null;
  const seen = new Set<string>();
  const blocks = (raw.blocks as Array<Record<string, unknown>>)
    .filter((b) => b && typeof b.id === "string" && b.id && !seen.has(b.id as string) && (seen.add(b.id as string), true))
    .map((b): ReportBlockDef => ({
      id: b.id as string,
      heading: str(b.heading, 200) || undefined,
      lead: str(b.lead, 200) || undefined,
      sections: ids(b.sections),
      fields: ids(b.fields),
      style: b.style === "bullets" || b.style === "numbered" ? b.style : "prose",
      fixed: str(b.fixed, 1000) || undefined,
      template: str(b.template, 1000) || undefined,
      manual: b.manual === true,
      required: b.required === true,
    }));
  if (blocks.length === 0) return null;
  const theme = (raw.theme || {}) as Record<string, unknown>;
  const fonts: ReportLayout["theme"]["fonts"] = {};
  for (const role of ["identity", "issuer", "heading", "body", "bold"] as ReportFontRole[]) {
    const path = str((theme.fonts as Record<string, unknown> | undefined)?.[role], 400);
    if (path) fonts[role] = path;
  }
  return {
    title: str(raw.title, 200),
    identity: (Array.isArray(raw.identity) ? raw.identity : []).map((l) => str(l, 200)).filter(Boolean).slice(0, 4),
    issuerLine: str(raw.issuerLine, 200),
    theme: { primary: HEX.test(str(theme.primary)) ? str(theme.primary) : "#1f2937", accent: HEX.test(str(theme.accent)) ? str(theme.accent) : "#6b7280", fonts },
    blocks,
    style: str(raw.style, 6000),
  };
}

const sentence = (text: string) => (/[.!?…:;]$/.test(text) ? text : `${text}.`);

/** One answer as a sentence. The form's item number stays out; a question keeps its mark and is followed by the answer. */
function entryText(e: FieldEntry, list = false): string {
  const label = e.field.label.trim() + (e.kind === "grid" && e.field.cell?.unit ? ` (${e.field.cell.unit})` : "");
  const isQuestion = /\?$/.test(label);
  const lead = isQuestion ? `${label} ` : `${label}: `;
  // A typed answer stands alone, except under a question: there the answer needs its question to be read.
  // In a list block the typed lines are the items themselves.
  if (e.kind === "long") return list ? e.value : sentence(isQuestion ? `${lead}${e.value}` : e.value);
  if (e.kind === "grid" && e.grid) {
    const rows = e.grid.rows.map((r) => `${r.label}: ${e.grid!.columns.map((c, i) => (r.cells[i] ? `${c} ${r.cells[i]}` : "")).filter(Boolean).join(", ")}`);
    return sentence(`${lead}${rows.join("; ")}`);
  }
  if (e.kind === "files") return "";
  const detail = e.detail ? (e.value ? ` (${e.detail.text})` : e.detail.text) : "";
  return sentence(`${lead}${e.value}${detail}`);
}

export function fillPlaceholders(template: string, p: ReportPlaceholders): string {
  const name = (p.patientName || "").trim();
  const of = !name ? "" : p.sex === "female" ? `da Sra. ${name}` : p.sex === "male" ? `do Sr. ${name}` : `de ${name}`;
  const out = template.replace(/\{de_paciente\}/g, of).replace(/\{paciente\}/g, name).replace(/\{data\}/g, formatDay(p.assessmentDate, p.lang || "pt"));
  // A placeholder without its value never prints a broken sentence.
  return (!name && /\{(de_)?paciente\}/.test(template)) || (!p.assessmentDate && template.includes("{data}")) ? "" : out;
}

function blockFields(schema: TemplateSchema, def: ReportBlockDef): TemplateField[] {
  const picked: TemplateField[] = [];
  const all = schema.sections.flatMap((s) => s.fields);
  for (const sid of def.sections || []) picked.push(...(schema.sections.find((s) => s.id === sid)?.fields || []));
  for (const fid of def.fields || []) { const f = all.find((x) => x.id === fid); if (f && !picked.includes(f)) picked.push(f); }
  return picked;
}

/** Every block of the layout with its text; nothing is invented: a block without answers has an empty source. */
export function composeReport(layout: ReportLayout, schema: TemplateSchema, responses: TemplateResponses, state: ReportState | null | undefined, ctx: TemplateContext & ReportPlaceholders = {}): ReportBlock[] {
  return layout.blocks.map((def) => {
    const parts = blockFields(schema, def).map((f) => fieldEntry(f, responses, ctx)).filter((e): e is FieldEntry => e !== null).map((e) => entryText(e, def.style !== "prose")).filter(Boolean);
    const body = def.style === "prose" ? parts.join(" ") : parts.join("\n");
    const source = body ? [def.fixed, body].filter(Boolean).join(def.style === "prose" ? " " : "\n") : def.template ? fillPlaceholders(def.template, ctx) : "";
    const saved = state?.blocks?.[def.id];
    const edited = typeof saved?.text === "string" && saved.text.trim() !== source.trim();
    const text = (edited ? saved!.text! : source).trim();
    const hidden = saved?.hidden === true;
    return { def, source, text, edited, hidden, printed: !!text && !hidden };
  });
}

/** Lines of a list block: one item per non-empty line, markers typed by hand removed. */
export const listItems = (text: string): string[] => text.split(/\n+/).map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter(Boolean);

/** Required blocks that still have no text; while any is listed the report is not issued. */
export const missingRequired = (blocks: ReportBlock[]): ReportBlock[] => blocks.filter((b) => b.def.required && !b.text);

const NUMBER = /\d+(?:[.,]\d+)?/g;
const numbers = (text: string) => (text.match(NUMBER) || []).map((n) => n.replace(",", "."));

/** A draft may rephrase, never measure: every figure it prints must exist in the answers it was written from. */
export function draftKeepsFigures(draft: string, source: string): boolean {
  const allowed = new Set(numbers(source));
  return numbers(draft).every((n) => allowed.has(n));
}

/** Blocks a draft may be requested for, with the text the model is allowed to read. */
export function draftableBlocks(blocks: ReportBlock[]): Array<{ id: string; lead: string; style: ReportBlockStyle; source: string }> {
  return blocks.filter((b) => !b.def.manual && !b.hidden && !!b.source && !b.def.template).map((b) => ({ id: b.def.id, lead: b.def.lead || b.def.heading || "", style: b.def.style || "prose", source: b.source }));
}
