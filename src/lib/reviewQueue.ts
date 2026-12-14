import { linkSafetyYes } from "@/lib/seniorModule";

/** Fila "Para revisar": avaliação concluída que o profissional ainda não marcou como revisada. */
export const isPendingReview = (a: any): boolean => a?.status === "completed" && !a?.reviewed_at;

/** Há resposta "Sim" em pergunta de segurança (sinais registrados ou respostas do link). */
export function hasSafetyYes(a: any): boolean {
  const detected = a?.red_flags?.detected;
  if (detected === true || (Array.isArray(detected) && detected.length > 0)) return true;
  return linkSafetyYes(a?.red_flags, a?.anamnesis_data).length > 0;
}

/**
 * Marcar como revisada sem abrir só vale para avaliação sem "Sim" em pergunta de
 * segurança; com "Sim", só depois de aberta, para o atalho não esconder o caso
 * que mais precisa ser lido.
 */
export const canMarkReviewed = (a: any, opened: ReadonlySet<string>): boolean =>
  !hasSafetyYes(a) || opened.has(String(a?.id));

const OPENED_KEY = "alivia:review:opened";

export function openedAssessmentIds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(OPENED_KEY);
    const list = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function markAssessmentOpened(id: string | null | undefined): void {
  if (!id) return;
  try {
    const ids = openedAssessmentIds();
    ids.add(id);
    sessionStorage.setItem(OPENED_KEY, JSON.stringify([...ids].slice(-200)));
  } catch { /* sem armazenamento: a avaliação precisa ser aberta de novo */ }
}

/** Pacientes da lista com pelo menos uma avaliação na fila. */
export function pendingAssessmentsOf(patientAssessments: any[] | null | undefined, pendingIds: ReadonlySet<string>): any[] {
  return (patientAssessments || []).filter((a) => pendingIds.has(String(a?.id)));
}
