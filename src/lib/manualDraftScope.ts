/**
 * Chave do rascunho da avaliação manual. Com cadastro, a chave é o cadastro (não muda se o nome
 * ou o e-mail forem corrigidos e não confunde homônimos). `legacy` é a chave que o mesmo paciente
 * usava antes (e-mail, senão nome), lida uma única vez para que um rascunho em andamento não se
 * perca na troca.
 */
const clean = (value: string | null | undefined) => (value || "").toLowerCase().trim();

export function manualDraftScope(
  professionalId: string,
  patient: { patientId?: string | null; patientEmail?: string | null; patientName?: string | null },
): { primary: string; legacy: string[] } {
  const previous = clean(patient.patientEmail) || clean(patient.patientName);
  const primary = `${professionalId}:${clean(patient.patientId) || previous}`;
  const legacyKey = `${professionalId}:${previous}`;
  return { primary, legacy: patient.patientId && previous && legacyKey !== primary ? [legacyKey] : [] };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Só um ID real de cadastro é gravado na avaliação (demonstrações usam identificadores próprios). */
export const registrationIdOrNull = (value: string | null | undefined): string | null =>
  value && UUID.test(value) ? value : null;
