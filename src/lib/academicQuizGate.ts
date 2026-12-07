/** Minimum score in a module's quiz before the module can be concluded (mirrors the database guard). */
export const QUIZ_PASS_PCT = 70;

export const moduleQuizKey = (trackId: string, orderIndex: number) => `${trackId}:${orderIndex}`;

/** Modules unlocked by a server-graded pass: quiz N of a track belongs to module N. */
export function passedModuleKeys(
  quizzes: { id: string; track_id: string; order_index: number }[],
  passes: { quiz_id: string }[],
): Set<string> {
  const passed = new Set(passes.map((p) => p.quiz_id));
  return new Set(quizzes.filter((q) => passed.has(q.id)).map((q) => moduleQuizKey(q.track_id, q.order_index)));
}

/** Answers keyed by question position, as the grading function reads them. */
export const quizAnswerPayload = (answers: Record<number, string>) =>
  Object.fromEntries(Object.entries(answers).map(([i, v]) => [String(i), String(v ?? "").toUpperCase()]));
