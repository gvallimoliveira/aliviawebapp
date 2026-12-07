// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SPECIALTY_QUESTIONNAIRES, getSpecialtyQuestionnaire } from "@/data/specialtyQuestionnaires";
import { submitQuestionnaireAnswers, validatedQuestionnaireAnswers } from "../../supabase/functions/submit-pending-questionnaire/submission";
const q = getSpecialtyQuestionnaire("acl_rsi")!;
const answers = Object.fromEntries(q.items.map(item => [item.id, 70]));
const pending = { id: "owned-by-token", questionnaire_id: q.id, status: "pending" };
function store() {
  let status = "pending";
  let saved: any;
  const admin = { from: () => ({ update: (payload: any) => {
    const filters: Record<string, string> = {};
    const chain = { eq: (key: string, value: string) => { filters[key] = value; return chain; }, select: async () => {
      if (status !== filters.status || filters.id !== pending.id) return { data: [], error: null };
      saved = payload; status = payload.status; return { data: [{ id: pending.id }], error: null };
    } };
    return chain;
  } }) };
  return { admin, saved: () => saved };
}
describe("public questionnaire trust boundary", () => {
  it("computes 70/100 from answers, ignoring a forged 999 score field", async () => {
    const s = store();
    const hostileRequest = { answers, score: { total: 999 } };
    expect(await submitQuestionnaireAnswers(s.admin, pending, hostileRequest.answers)).toMatchObject({ ok: true });
    expect(s.saved().score.total).toBe(70);
    expect(s.saved().score.max).toBe(100);
    expect(s.saved().answers).toEqual(answers);
  });
  it.each([{}, [], null, { ...answers, rsi1: "70" }, { ...answers, rsi1: -10 }, { ...answers, rsi1: 110 }, { ...answers, rsi1: 73 }, { ...answers, extra: 0 }, { ...answers, rsi1: NaN }])("rejects incomplete or out-of-scale answers %#", async input => {
    const s = store();
    expect(await submitQuestionnaireAnswers(s.admin, pending, input)).toMatchObject({ ok: false, status: 400 });
    expect(s.saved()).toBeUndefined();
  });
  it("uses only the linked instrument, rejects unknown ones", () => {
    expect(() => validatedQuestionnaireAnswers("made-up", answers)).toThrow("unknown_questionnaire");
  });
  it.each(SPECIALTY_QUESTIONNAIRES.map(q => [q.id, q] as const))("accepts complete valid values for %s", (_id, instrument) => {
    const valid = Object.fromEntries(instrument.items.map(item => [item.id, item.type === "choice" ? item.options![0].value : (item.min ?? 0)]));
    expect(validatedQuestionnaireAnswers(instrument.id, valid)).toEqual(valid);
  });
  it("rejects an out-of-range numeric measurement", () => {
    const numeric = SPECIALTY_QUESTIONNAIRES.find(q => q.items.some(i => i.type === "number"))!;
    const valid = Object.fromEntries(numeric.items.map(i => [i.id, i.options?.[0].value ?? i.min ?? 0]));
    const item = numeric.items.find(i => i.type === "number")!;
    expect(() => validatedQuestionnaireAnswers(numeric.id, { ...valid, [item.id]: (item.max ?? 1000) + 1 })).toThrow("invalid_answers");
  });
  it.each(["completed", "cancelled"])("does not change a %s questionnaire", async status => {
    const s = store();
    expect(await submitQuestionnaireAnswers(s.admin, { ...pending, status }, answers)).toMatchObject({ ok: false, status: 409 });
    expect(s.saved()).toBeUndefined();
  });
  it("lets exactly one simultaneous completion win", async () => {
    const s = store();
    const outcomes = await Promise.all([submitQuestionnaireAnswers(s.admin, pending, answers), submitQuestionnaireAnswers(s.admin, pending, answers)]);
    expect(outcomes.filter(x => x.ok)).toHaveLength(1);
    expect(outcomes.filter(x => x.status === 409)).toHaveLength(1);
  });
});
