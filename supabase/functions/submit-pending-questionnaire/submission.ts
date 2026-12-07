import { getSpecialtyQuestionnaire, scoreSpecialtyQuestionnaire } from "../_shared/specialtyQuestionnaires.ts";

/** The link identifies the instrument; request scores and instrument IDs are never trusted. */
export function validatedQuestionnaireAnswers(questionnaireId: string, input: unknown): Record<string, number> {
  const q = getSpecialtyQuestionnaire(questionnaireId);
  if (!q) throw new Error("unknown_questionnaire");
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("invalid_answers");
  const raw = input as Record<string, unknown>;
  if (Object.keys(raw).length !== q.items.length) throw new Error("invalid_answers");
  const answers: Record<string, number> = {};
  for (const item of q.items) {
    const value = raw[item.id];
    if (!Object.prototype.hasOwnProperty.call(raw, item.id) || typeof value !== "number" || !Number.isFinite(value)) throw new Error("invalid_answers");
    if (item.type === "choice" && !item.options?.some((o) => o.value === value)) throw new Error("invalid_answers");
    if (item.type === "number" && ((item.min !== undefined && value < item.min) || (item.max !== undefined && value > item.max))) throw new Error("invalid_answers");
    answers[item.id] = value;
  }
  return answers;
}

export async function submitQuestionnaireAnswers(
  // deno-lint-ignore no-explicit-any
  admin: any,
  pending: { id: string; questionnaire_id: string; status: string },
  input: unknown,
): Promise<{ ok: boolean; status: number; error?: string }> {
  if (pending.status !== "pending") return { ok: false, status: 409, error: "already_completed" };
  let answers: Record<string, number>;
  try { answers = validatedQuestionnaireAnswers(pending.questionnaire_id, input); }
  catch (e) { return { ok: false, status: 400, error: e instanceof Error ? e.message : "invalid_answers" }; }
  const score = scoreSpecialtyQuestionnaire(pending.questionnaire_id, answers);
  const { data, error } = await admin.from("pending_questionnaires").update({
    status: "completed", answers, score, completed_at: new Date().toISOString(), completed_via: "patient_link",
  }).eq("id", pending.id).eq("status", "pending").select("id");
  if (error) return { ok: false, status: 500, error: "update_failed" };
  if (!data?.length) return { ok: false, status: 409, error: "already_completed" };
  return { ok: true, status: 200 };
}
