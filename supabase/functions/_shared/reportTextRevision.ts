/**
 * Revisão de texto para o relatório: ortografia e termo leigo → técnico, nunca o conteúdo.
 * O texto digitado fica intacto no prontuário; a versão revisada é guardada ao lado, com o texto
 * de origem, e só vale enquanto esse texto de origem não mudar.
 */

/** Textos livres que o relatório imprime. Medicamentos ficam fora: nome e dose de remédio nunca são reescritos. */
export const REPORT_TEXT_KEYS = [
  "customComplaint", "history", "previousSurgeries", "previousTreatments", "aggravatingFactors", "relievingFactors",
  "complementaryExams", "functionalTests", "additionalClinicalNotes", "preventionGoalDetails",
] as const;
export type ReportTextKey = (typeof REPORT_TEXT_KEYS)[number];
export const REPORT_TEXT_MAX = 4000;

export interface ReportTextEntry { source: string; text: string }
export interface ReportText { v: 1; at: string; fields: Partial<Record<ReportTextKey, ReportTextEntry>> }

const norm = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Campos com texto digitado, prontos para revisão. */
export function revisableFields(anamnesis: unknown): Partial<Record<ReportTextKey, string>> {
  const a = (anamnesis && typeof anamnesis === "object" ? anamnesis : {}) as Record<string, unknown>;
  const out: Partial<Record<ReportTextKey, string>> = {};
  for (const key of REPORT_TEXT_KEYS) {
    const text = norm(a[key]);
    if (text.length >= 3 && text.length <= REPORT_TEXT_MAX && /[A-Za-zÀ-ÿ]{3}/.test(text)) out[key] = text;
  }
  return out;
}

const numbers = (t: string) => (t.match(/\d+(?:[.,]\d+)?/g) || []).map((n) => String(Number(n.replace(",", ".")))).sort();
const sides = (t: string) => (t.toLowerCase().match(/direit\w*|esquerd\w*|bilatera\w*|\bright\b|\bleft\b|derech\w*|izquierd\w*/g) || [])
  .map((w) => (/^(direit|right|derech)/.test(w) ? "R" : /^bilatera/.test(w) ? "B" : "L")).sort();
const negations = (t: string) => (t.toLowerCase().match(/\bn[ãa]o\b|\bnega\w*|\bsem\b|\bnunca\b|\bnenhum\w*|\bnot\b|\bno\b|\bnever\b|\bwithout\b|\bdenies\b|\bsin\b|\bning[uú]n\w*/g) || []).length;
const equal = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * A revisão só é aceita quando preserva o que não pode mudar: todos os números (doses, datas,
 * medidas), os lados e a quantidade de negações, com tamanho próximo do original.
 */
export function revisionKeepsFacts(original: string, revised: string): boolean {
  const a = norm(original), b = norm(revised);
  if (!a || !b || b.length > REPORT_TEXT_MAX) return false;
  if (b.length < a.length * 0.5 || b.length > a.length * 1.8 + 40) return false;
  return equal(numbers(a), numbers(b)) && equal(sides(a), sides(b)) && negations(a) === negations(b);
}

const stored = (anamnesis: unknown): ReportText["fields"] => {
  const fields = (anamnesis as { reportText?: ReportText } | null)?.reportText?.fields;
  return fields && typeof fields === "object" ? fields : {};
};

/** Revisões em vigor: só as que ainda correspondem ao texto digitado. */
export function activeRevisions(anamnesis: unknown): Array<{ key: ReportTextKey; original: string; revised: string }> {
  const a = (anamnesis && typeof anamnesis === "object" ? anamnesis : {}) as Record<string, unknown>;
  const fields = stored(a);
  return REPORT_TEXT_KEYS.flatMap((key) => {
    const entry = fields[key];
    const original = norm(a[key]);
    const revised = norm(entry?.text);
    return entry && original && revised && norm(entry.source) === original && revised !== original ? [{ key, original, revised }] : [];
  });
}

/** Cópia da anamnese com os textos revisados no lugar, só para montar o relatório. */
export function withReportText<T>(anamnesis: T): T {
  const active = activeRevisions(anamnesis);
  if (!active.length) return anamnesis;
  const copy = { ...(anamnesis as Record<string, unknown>) };
  for (const r of active) copy[r.key] = r.revised;
  return copy as T;
}

/** Grava as revisões aprovadas (e só elas) ao lado dos textos; lista vazia remove o bloco. */
export function withApprovedRevisions<T extends Record<string, unknown>>(anamnesis: T, approved: Partial<Record<ReportTextKey, string>>, at: string): T {
  const fields: ReportText["fields"] = {};
  for (const key of REPORT_TEXT_KEYS) {
    const source = norm(anamnesis[key]);
    const text = norm(approved[key]);
    if (source && text && text !== source && revisionKeepsFacts(source, text)) fields[key] = { source, text };
  }
  const { reportText: _old, ...rest } = anamnesis as Record<string, unknown>;
  return (Object.keys(fields).length ? { ...rest, reportText: { v: 1, at, fields } } : rest) as T;
}
