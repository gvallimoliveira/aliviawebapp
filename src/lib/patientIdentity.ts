/**
 * Identidade do paciente no prontuário: o que liga um registro (programa de exercícios,
 * nota de voz) a um paciente é a cadeia cadastro → avaliações, nunca o texto do nome.
 * O nome só decide para registros antigos que não guardam nenhum dos dois vínculos, e aí
 * vale qualquer nome que a própria cadeia já usou (cadastro e avaliações ligadas), para
 * que apelido, abreviação, acento ou maiúscula não escondam o que já estava ligado.
 */

export interface PatientIdentity {
  /** ID do cadastro (patients.id), quando existe. */
  patientId: string | null;
  /** Todos os cadastros reunidos neste prontuário (duplicados antigos do mesmo paciente). */
  patientIds?: ReadonlySet<string>;
  /** IDs das avaliações agrupadas neste prontuário. */
  assessmentIds: ReadonlySet<string>;
  /** Nomes normalizados usados pelo cadastro e pelas avaliações ligadas. */
  names: ReadonlySet<string>;
}

export interface LinkedRow {
  patient_id?: string | null;
  assessment_id?: string | null;
  patient_name?: string | null;
}

/** Compara nomes sem acento, caixa, pontuação solta ou espaços repetidos. Nunca abrevia. */
export function normalizePersonName(value: string | null | undefined): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,;]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Nome exibido: o do cadastro é o oficial; o da avaliação vale só quando não há cadastro. */
export function officialPatientName(registrationName: string | null | undefined, fallback: string): string {
  const official = (registrationName || "").trim();
  return official || fallback;
}

export function buildPatientIdentity(group: {
  name?: string | null;
  patientRecord?: { id?: string | null; full_name?: string | null } | null;
  registrationIds?: string[] | null;
  assessments?: Array<{ id?: string | null; patient_name?: string | null }> | null;
} | null | undefined): PatientIdentity {
  const names = new Set<string>();
  const add = (v: string | null | undefined) => { const n = normalizePersonName(v); if (n) names.add(n); };
  add(group?.name);
  add(group?.patientRecord?.full_name);
  const assessmentIds = new Set<string>();
  for (const a of group?.assessments || []) {
    if (a?.id) assessmentIds.add(a.id);
    add(a?.patient_name);
  }
  const patientIds = new Set<string>(group?.registrationIds || []);
  if (group?.patientRecord?.id) patientIds.add(group.patientRecord.id);
  return { patientId: group?.patientRecord?.id || null, patientIds, assessmentIds, names };
}

/**
 * O registro pertence a este prontuário?
 * 1) cadastro gravado: só o mesmo cadastro; 2) avaliação gravada: só uma avaliação deste
 * prontuário; 3) sem nenhum vínculo (registro antigo): nome igual a um nome da cadeia.
 * Um vínculo gravado que aponta para outro paciente nunca é vencido pelo nome (homônimos).
 */
export function belongsToPatient(row: LinkedRow | null | undefined, identity: PatientIdentity): boolean {
  if (!row) return false;
  if (row.patient_id) return row.patient_id === identity.patientId || !!identity.patientIds?.has(row.patient_id);
  if (row.assessment_id) return identity.assessmentIds.has(row.assessment_id);
  const name = normalizePersonName(row.patient_name);
  return !!name && identity.names.has(name);
}
