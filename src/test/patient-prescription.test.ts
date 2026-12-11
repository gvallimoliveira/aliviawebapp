import { describe, expect, it } from "vitest";
import { buildAssessmentEvidence, isPremiumSelfAssessment, validatePatientPlan } from "../../supabase/functions/_shared/patient-prescription";

describe("plano conservador e individualização premium", () => {
  const evidence = buildAssessmentEvidence({ anamnesis: { customComplaint: "Dor anterior no joelho", romTable: [{ movement: "Dorsiflexão", rightValue: "10" }], notes: "Relata dificuldade de força no quadril", email: "private@example.test" } });
  const exercise = { name: "Mobilidade", evidencePaths: ["anamnesis.romTable.0.rightValue"] };
  const plan = (count: number) => ({ phases: [{ id: "short_term", exercises: Array.from({ length: count }, () => exercise) }, { id: "medium_term", exercises: [] }, { id: "long_term", exercises: [] }] });
  it("preserva ADM medida e relato sem transformar relato em medida", () => {
    expect(evidence["anamnesis.romTable.0.rightValue"]).toBe("10");
    expect(evidence["anamnesis.notes"]).toBe("Relata dificuldade de força no quadril");
    expect(Object.values(evidence)).not.toContain("private@example.test");
  });
  it("não inventa dorsiflexão num caso que relata apenas quadril", () => {
    const hip = buildAssessmentEvidence({ anamnesis: { notes: "Relata insuficiência de força no quadril" } });
    expect(() => validatePatientPlan(plan(2), hip)).toThrow("vínculo verificável");
  });
  it("aceita 2 e 3 exercícios essenciais; rejeita 4 no curto prazo", () => {
    expect(() => validatePatientPlan(plan(2), evidence)).not.toThrow();
    expect(() => validatePatientPlan(plan(3), evidence)).not.toThrow();
    expect(() => validatePatientPlan(plan(4), evidence)).toThrow("limite conservador");
  });
  it("médio prazo aceita até 6 e longo prazo até 7; acima disso rejeita", () => {
    const later = (medium: number, long: number) => ({ phases: [{ id: "short_term", exercises: [exercise] }, { id: "medium_term", exercises: Array.from({ length: medium }, () => exercise) }, { id: "long_term", exercises: Array.from({ length: long }, () => exercise) }] });
    expect(() => validatePatientPlan(later(5, 6), evidence)).not.toThrow();
    expect(() => validatePatientPlan(later(6, 7), evidence)).not.toThrow();
    expect(() => validatePatientPlan(later(7, 6), evidence)).toThrow("limite de exercícios");
    expect(() => validatePatientPlan(later(5, 8), evidence)).toThrow("limite de exercícios");
  });
  it("não exige mínimo nas etapas futuras quando a segurança pede menos", () => {
    expect(() => validatePatientPlan(plan(2), evidence)).not.toThrow();
  });
  it("permite orientação sem exercício quando segurança impede prescrição", () => {
    expect(() => validatePatientPlan(plan(0), evidence)).not.toThrow();
  });
  it("exige vínculo com achado existente e rejeita preenchimento sem evidência", () => {
    const unsupported = plan(1);
    unsupported.phases[0].exercises = [{ name: "Respiração", evidencePaths: [] }];
    expect(() => validatePatientPlan(unsupported, evidence)).toThrow("vínculo verificável");
  });
  it("reserva personalização aprofundada para premium sem vínculo clínico", () => {
    expect(isPremiumSelfAssessment("premium", { type: "premium" })).toBe(true);
    expect(isPremiumSelfAssessment("premium", { type: "premium", clinic_id: "clinic" })).toBe(false);
    expect(isPremiumSelfAssessment("premium", { type: "professional", professional_id: "pro" })).toBe(false);
    expect(isPremiumSelfAssessment("professional")).toBe(false);
  });
  it("dados adicionais de outro caso mudam o acervo efetivamente enviado", () => {
    expect(buildAssessmentEvidence({ anamnesis: { notes: "Déficit de quadril" } })).not.toEqual(buildAssessmentEvidence({ anamnesis: { notes: "Déficit de dorsiflexão" } }));
  });
  it("rejeita esforço 6 e 3 séries; aceita RPE 3–5 e até 2 séries", () => {
    const dose = (rpe: number, sets: string) => ({ phases: [{ id: "short_term", exercises: [{ ...exercise, category: "strengthening", sets, effortRpe: rpe, regression: "Reduzir amplitude", monitoring24h: "Suspender se piorar amanhã" }] }, { id: "medium_term", exercises: [] }, { id: "long_term", exercises: [] }] });
    expect(() => validatePatientPlan(dose(3, "1"), evidence, true)).not.toThrow();
    expect(() => validatePatientPlan(dose(5, "2"), evidence, true)).not.toThrow();
    expect(() => validatePatientPlan(dose(6, "2"), evidence, true)).toThrow("não conservador");
    expect(() => validatePatientPlan(dose(4, "3"), evidence, true)).toThrow("não conservador");
  });
  it("não aceita fases ausentes nem justificativa baseada só em hipótese", () => {
    expect(() => validatePatientPlan({ phases: [] }, null)).toThrow("incompleto");
    const p = plan(1);
    p.phases[0].exercises = [{ name: "Força", evidencePaths: ["preliminaryHypothesis.hypothesis"] }];
    expect(() => validatePatientPlan(p, { "preliminaryHypothesis.hypothesis": "Fraqueza suspeita" })).toThrow("vínculo verificável");
  });
  it("aceita referência ao campo de teste existente sem exigir índice artificial", () => {
    const p = plan(1);
    p.phases[0].exercises = [{ name: "Mobilidade", evidencePaths: ["anamnesis.romTable"] }];
    expect(() => validatePatientPlan(p, evidence)).not.toThrow();
  });
});