// Generic form templates: the structure of a form (sections, fields, types) is data stored with the
// template row, never code. This module only knows field TYPES; it carries no label of any form.
// Pure and shared by the screen, the PDF and the suggestions function (re-exported by src/lib/formTemplate.ts).

export type FieldType =
  | "text" | "textarea" | "number" | "date" | "radio" | "checkbox" | "boolean" | "scale" | "grid" | "attachment" | "computed";

export interface TemplateOption { value: string; label: string }
export interface GridAxis { id: string; label: string }
export interface TemplateCompute {
  /** age: whole years between the date field in `of[0]` and the assessment date. mean/sum: over numeric refs. */
  op: "age" | "mean" | "sum";
  /** Field ids; a grid cell is "<fieldId>.<rowId>.<columnId>". */
  of: string[];
  decimals?: number;
}
export interface TemplateField {
  id: string;
  label: string;
  type: FieldType;
  /** Printed before the label, as in the paper form ("1", "2"...). */
  number?: string;
  hint?: string;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  options?: TemplateOption[];
  /** Free text that goes with a choice; `when` lists the choice values that open it (absent = always). */
  detail?: { label: string; when?: string[] };
  /** Prefilled once from the patient record; stays editable. */
  source?: "patient.full_name" | "patient.sex" | "patient.birth_date";
  /** Short answers flagged compact share a row on screen and in the PDF. */
  compact?: boolean;
  rows?: GridAxis[];
  columns?: GridAxis[];
  cell?: { type: "number" | "text"; unit?: string; min?: number; max?: number };
  /** Rows computed per column under the grid (e.g. mean of the attempts). */
  footer?: Array<{ id: string; label: string; op: "mean" | "sum"; decimals?: number }>;
  compute?: TemplateCompute;
  /** Key of a fact the app already measured (assessmentFactCatalog); the value is copied on request, with its date. */
  import?: string;
  /** Grid only: "<rowId>.<columnId>" -> fact key. */
  importCells?: Record<string, string>;
}
export interface TemplateSection {
  id: string;
  title: string;
  /** Sections sharing a group print under one group heading. */
  group?: string;
  /** Written by the professional alone: never sent to the suggestions function. */
  aiExclude?: boolean;
  fields: TemplateField[];
}
export interface TemplateSchema { version?: number; sections: TemplateSection[]; /** Layout of the issued report; data like everything else. */ report?: unknown }
export type TemplateResponses = Record<string, unknown>;
export interface TemplateAttachment { path: string; name: string; size?: number; type?: string }
export interface TemplateContext { assessmentDate?: string | null; lang?: "pt" | "en" | "es" }

const FIELD_TYPES: FieldType[] = ["text", "textarea", "number", "date", "radio", "checkbox", "boolean", "scale", "grid", "attachment", "computed"];

/** Keeps only what the renderer understands; a malformed template never crashes the record. */
export function normalizeSchema(raw: unknown): TemplateSchema {
  const sections = Array.isArray((raw as TemplateSchema | null)?.sections) ? (raw as TemplateSchema).sections : [];
  const seen = new Set<string>();
  return {
    version: Number((raw as TemplateSchema | null)?.version) || 1,
    ...((raw as TemplateSchema | null)?.report && typeof (raw as TemplateSchema).report === "object" ? { report: (raw as TemplateSchema).report } : {}),
    sections: sections
      .filter((s) => s && typeof s.id === "string" && Array.isArray(s.fields))
      .map((s) => ({
        ...s,
        title: String(s.title ?? ""),
        fields: s.fields.filter((f) => {
          if (!f || typeof f.id !== "string" || !f.id || seen.has(f.id) || !FIELD_TYPES.includes(f.type)) return false;
          if (f.type === "grid" && (!Array.isArray(f.rows) || !Array.isArray(f.columns))) return false;
          seen.add(f.id);
          return true;
        }),
      })),
  };
}

export const detailKey = (fieldId: string) => `${fieldId}__detail`;

export function toNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const text = value.trim().replace(",", ".");
  if (!text || !/^-?\d+(\.\d+)?$/.test(text)) return null;
  return Number(text);
}

export function formatNumber(value: number, decimals: number | undefined, lang: string = "pt"): string {
  const fixed = decimals === undefined ? String(Math.round(value * 100) / 100) : value.toFixed(decimals);
  return lang === "en" ? fixed : fixed.replace(".", ",");
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function formatDay(value: unknown, lang: string = "pt"): string {
  const m = typeof value === "string" ? ISO_DAY.exec(value) : null;
  if (!m) return "";
  return lang === "en" ? `${m[2]}/${m[3]}/${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

/** Whole years completed on the reference day; null for missing, malformed or future birth dates. */
export function ageOn(birth: unknown, reference: unknown): number | null {
  const b = typeof birth === "string" ? ISO_DAY.exec(birth) : null;
  const r = typeof reference === "string" ? ISO_DAY.exec(reference) : null;
  if (!b || !r) return null;
  let age = Number(r[1]) - Number(b[1]);
  if (Number(r[2]) < Number(b[2]) || (Number(r[2]) === Number(b[2]) && Number(r[3]) < Number(b[3]))) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

export function gridCell(responses: TemplateResponses, fieldId: string, rowId: string, columnId: string): unknown {
  const grid = responses[fieldId] as Record<string, Record<string, unknown>> | undefined;
  return grid?.[rowId]?.[columnId];
}

function readRef(responses: TemplateResponses, ref: string): unknown {
  const parts = ref.split(".");
  return parts.length === 3 ? gridCell(responses, parts[0], parts[1], parts[2]) : responses[ref];
}

function aggregate(op: "mean" | "sum", values: unknown[]): number | null {
  const numbers = values.map(toNumber).filter((n): n is number => n !== null);
  if (numbers.length === 0) return null;
  const total = numbers.reduce((a, b) => a + b, 0);
  return op === "sum" ? total : total / numbers.length;
}

/** Deterministic value of a computed field; empty inputs are ignored and nothing filled yields null. */
export function computeValue(field: TemplateField, responses: TemplateResponses, ctx: TemplateContext = {}): number | null {
  const c = field.compute;
  if (!c || !Array.isArray(c.of) || c.of.length === 0) return null;
  if (c.op === "age") return ageOn(readRef(responses, c.of[0]), ctx.assessmentDate);
  return aggregate(c.op, c.of.map((ref) => readRef(responses, ref)));
}

export function gridFooterValue(field: TemplateField, responses: TemplateResponses, op: "mean" | "sum", columnId: string): number | null {
  return aggregate(op, (field.rows || []).map((row) => gridCell(responses, field.id, row.id, columnId)));
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : typeof value === "number" && Number.isFinite(value) ? String(value) : "");
const withUnit = (value: string, unit?: string) => (value && unit ? `${value} ${unit}` : value);
const YES_NO: Record<string, [string, string]> = { pt: ["Sim", "Não"], en: ["Yes", "No"], es: ["Sí", "No"] };

export interface FieldEntry {
  field: TemplateField;
  label: string;
  /** short: one line beside the label; long: prose under it; grid: table; files: attachment names. */
  kind: "short" | "long" | "grid" | "files";
  value: string;
  detail?: { label: string; text: string };
  grid?: { columns: string[]; rows: Array<{ label: string; cells: string[]; computed?: boolean }> };
  files?: TemplateAttachment[];
}
export interface SectionEntries { section: TemplateSection; entries: FieldEntry[] }

/** What was actually answered for one field, ready to print; null when there is nothing to show. */
export function fieldEntry(field: TemplateField, responses: TemplateResponses, ctx: TemplateContext = {}): FieldEntry | null {
  const lang = ctx.lang || "pt";
  const label = field.number ? `${field.number}. ${field.label}` : field.label;
  const raw = responses[field.id];
  const detailText = field.detail ? text(responses[detailKey(field.id)]) : "";
  const detail = detailText && field.detail ? { label: field.detail.label, text: detailText } : undefined;
  const short = (value: string): FieldEntry | null => (value || detail ? { field, label, kind: "short", value, detail } : null);

  switch (field.type) {
    case "text": return short(withUnit(text(raw), field.unit));
    case "textarea": { const v = text(raw); return v ? { field, label, kind: "long", value: v } : null; }
    case "number":
    case "scale": {
      const n = toNumber(raw);
      const value = n === null ? "" : withUnit(formatNumber(n, undefined, lang), field.unit);
      return short(field.type === "scale" && value && field.max !== undefined && !field.unit ? `${value}/${formatNumber(field.max, undefined, lang)}` : value);
    }
    case "date": return short(formatDay(raw, lang));
    case "boolean": { const [yes, no] = YES_NO[lang] || YES_NO.pt; return short(raw === "yes" ? yes : raw === "no" ? no : ""); }
    case "radio": return short(field.options?.find((o) => o.value === raw)?.label || "");
    case "checkbox": {
      const picked = Array.isArray(raw) ? raw : [];
      return short((field.options || []).filter((o) => picked.includes(o.value)).map((o) => o.label).join(", "));
    }
    case "computed": {
      const n = computeValue(field, responses, ctx);
      return n === null ? null : short(withUnit(formatNumber(n, field.compute?.decimals ?? (field.compute?.op === "age" ? 0 : 1), lang), field.unit));
    }
    case "grid": {
      const columns = field.columns || [];
      const cellText = (v: unknown) => (field.cell?.type === "text" ? text(v) : (() => { const n = toNumber(v); return n === null ? "" : formatNumber(n, undefined, lang); })());
      const rows = (field.rows || [])
        .map((row) => ({ label: row.label, cells: columns.map((col) => cellText(gridCell(responses, field.id, row.id, col.id))) }))
        .filter((row) => row.cells.some(Boolean));
      if (rows.length === 0) return null;
      const footer = (field.footer || []).map((f) => ({
        label: f.label,
        computed: true,
        cells: columns.map((col) => { const n = gridFooterValue(field, responses, f.op, col.id); return n === null ? "" : formatNumber(n, f.decimals ?? 1, lang); }),
      }));
      const unit = field.cell?.unit;
      return { field, label: unit ? `${label} (${unit})` : label, kind: "grid", value: "", grid: { columns: columns.map((c) => c.label), rows: [...rows, ...footer] } };
    }
    case "attachment": {
      const files = (Array.isArray(raw) ? raw : []).filter((f): f is TemplateAttachment => !!f && typeof f.path === "string" && typeof f.name === "string");
      return files.length ? { field, label, kind: "files", value: files.map((f) => f.name).join(", "), files } : null;
    }
    default: return null;
  }
}

/** Sections with at least one answer, in template order; empty fields and empty sections are left out. */
export function filledSections(schema: TemplateSchema, responses: TemplateResponses, ctx: TemplateContext = {}): SectionEntries[] {
  return schema.sections
    .map((section) => ({ section, entries: section.fields.map((f) => fieldEntry(f, responses, ctx)).filter((e): e is FieldEntry => e !== null) }))
    .filter((s) => s.entries.length > 0);
}

export function countAnswered(schema: TemplateSchema, responses: TemplateResponses, ctx: TemplateContext = {}): { answered: number; total: number } {
  const fields = schema.sections.flatMap((s) => s.fields).filter((f) => f.type !== "computed");
  return { total: fields.length, answered: fields.filter((f) => fieldEntry(f, responses, ctx) !== null).length };
}

/** Plain text of the answers for the suggestions function. Sections flagged aiExclude and file contents never go. */
export function answersAsText(schema: TemplateSchema, responses: TemplateResponses, ctx: TemplateContext = {}): string {
  const lines: string[] = [];
  for (const { section, entries } of filledSections(schema, responses, ctx)) {
    if (section.aiExclude) continue;
    lines.push(`## ${[section.group, section.title].filter(Boolean).join(" / ")}`);
    for (const e of entries) {
      // The patient's name is not needed to read the answers and never leaves with them.
      if (e.field.source === "patient.full_name") continue;
      if (e.kind === "files") { lines.push(`- ${e.label}: ${e.files?.length || 0} anexo(s) (conteúdo não enviado)`); continue; }
      if (e.kind === "grid" && e.grid) {
        lines.push(`- ${e.label}:`);
        for (const row of e.grid.rows) lines.push(`  - ${row.label}: ${e.grid.columns.map((c, i) => (row.cells[i] ? `${c} ${row.cells[i]}` : "")).filter(Boolean).join("; ")}`);
        continue;
      }
      lines.push(`- ${e.label}: ${[e.value, e.detail ? `${e.detail.label} ${e.detail.text}` : ""].filter(Boolean).join(" · ")}`);
    }
  }
  return lines.join("\n");
}

/** First-time values copied from the patient record; never overwrites an answer already given. */
export function prefillFromPatient(schema: TemplateSchema, responses: TemplateResponses, patient: { full_name?: string | null; sex?: string | null; birth_date?: string | null }): TemplateResponses {
  const next = { ...responses };
  for (const field of schema.sections.flatMap((s) => s.fields)) {
    if (!field.source || next[field.id] !== undefined) continue;
    const value = field.source === "patient.full_name" ? patient.full_name : field.source === "patient.sex" ? patient.sex : patient.birth_date;
    if (!value) continue;
    if (field.type === "radio" && !field.options?.some((o) => o.value === value)) continue;
    next[field.id] = value;
  }
  return next;
}
