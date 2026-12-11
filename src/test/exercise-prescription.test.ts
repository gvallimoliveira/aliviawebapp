import { describe, expect, it } from "vitest";
import { EXERCISE_PRESCRIPTION_POLICY, HEP_LEVEL_VOLUME, PHASE_VOLUME, filterIndicatedExercises, hasBreathingIndication, hepItemCap } from "../../supabase/functions/_shared/exercise-prescription";

const exercises = [
  { name: "Respiração diafragmática", category: "breathing" },
  { name: "Agachamento até cadeira", category: "strengthening" },
  { name: "Remada com elástico", category: "strengthening" },
];

describe("proteção da região artrodesada", () => {
  it.each([
    "Mobilização da região artrodesada",
    "Alongamento do segmento fusionado",
    "Range of motion of fused joint",
    "Movilización de la artrodesis",
  ])("não oferece ganho de mobilidade explicitamente na fusão: %s", name => {
    expect(filterIndicatedExercises([{ name, category: "mobility" }], { previousSurgeries: "Artrodese" })).toEqual([]);
  });
  it("não exclui toda mobilidade regional ou controle por haver artrodese", () => {
    const items = [
      { name: "Mobilidade de quadril", category: "mobility" },
      { name: "Controle do tronco", category: "stability" },
      { name: "Elevação anterior assistida com bastão", category: "mobility" },
    ];
    expect(filterIndicatedExercises(items, { previousSurgeries: "Artrodese lombar" })).toEqual(items);
  });
  it("protege também com indicação respiratória e preserva a lista original", () => {
    const items = [{ name: "Mobilização da articulação artrodesada" }, ...exercises];
    const original = structuredClone(items);
    expect(filterIndicatedExercises(items, { conditions: ["DPOC"] })).toEqual(exercises);
    expect(items).toEqual(original);
  });
});

describe("prescrição respiratória por indicação, não por preenchimento", () => {
  it("queixa isolada no joelho com EVA 8 mantém força e exclui respiração", () => {
    expect(filterIndicatedExercises(exercises, { chiefComplaint: "Dor no joelho ao agachar", painScore: 8 })).toEqual(exercises.slice(1));
  });
  it("mecanismo nociplástico sozinho não indica respiração", () => {
    expect(hasBreathingIndication({ painMechanismResolved: { mechanism: "nociplastic" }, painScore: 7 })).toBe(false);
  });
  it("idade, queda e fadiga inespecífica não indicam respiração", () => {
    expect(hasBreathingIndication({ ageRange: "anamnesis.age.over_55", chiefComplaints: ["Quedas", "Fadiga", "Fraqueza"] })).toBe(false);
  });
  it("dispneia documentada permite avaliação de exercícios respiratórios", () => {
    expect(filterIndicatedExercises(exercises, { chiefComplaints: ["Dispneia aos esforços"] })).toEqual(exercises);
  });
  it("DPOC documentada permite, sem obrigar a acrescentar exercício", () => {
    expect(filterIndicatedExercises(exercises.slice(1), { conditions: ["DPOC"] })).toEqual(exercises.slice(1));
  });
  it("a preposição portuguesa no não nega uma indicação documentada", () => {
    expect(hasBreathingIndication({ notes: "Treino no pós-operatório de cirurgia torácica" })).toBe(true);
  });
  it("reconhece treino inspiratório mesmo sem categoria respiratória", () => {
    expect(filterIndicatedExercises([{ name: "Treinamento muscular inspiratório", category: "strengthening" }], {})).toEqual([]);
  });
  it("negação de sintoma não vira indicação", () => {
    expect(hasBreathingIndication({ notes: "Sem dispneia. Nega asma." })).toBe(false);
  });
  it("negativo separado não apaga condição positiva", () => {
    expect(hasBreathingIndication({ notes: "Sem dispneia; DPOC em acompanhamento" })).toBe(true);
  });
  it("relaxamento respiratório explicitamente registrado pode ser pertinente", () => {
    expect(hasBreathingIndication({ observations: "Controle respiratório: respiração diafragmática para relaxamento na crise" })).toBe(true);
  });
  it("ansiedade isolada não indica exercício respiratório", () => {
    expect(hasBreathingIndication({ conditions: ["Ansiedade"] })).toBe(false);
  });
  it.each(["No dyspnea", "Sin disnea", "Denies asthma"])("respeita negativo em idiomas existentes: %s", notes => {
    expect(hasBreathingIndication({ notes })).toBe(false);
  });
  it("não altera os exercícios originais ou históricos", () => {
    const original = structuredClone(exercises);
    filterIndicatedExercises(exercises, {});
    expect(exercises).toEqual(original);
  });
});

describe("volume por momento: do foco local à cadeia completa", () => {
  it("curto prazo 2–3, médio prazo 4–5 e longo prazo 5–6, com teto 7", () => {
    expect(PHASE_VOLUME.short_term).toMatchObject({ min: 2, max: 3, ceiling: 3 });
    expect(PHASE_VOLUME.medium_term).toMatchObject({ min: 4, max: 5 });
    expect(PHASE_VOLUME.long_term).toMatchObject({ min: 5, max: 6, ceiling: 7 });
  });
  it("o HEP do Agente segue os mesmos números por nível", () => {
    expect(HEP_LEVEL_VOLUME.intermediate).toEqual({ min: 4, max: 5 });
    expect(HEP_LEVEL_VOLUME.advanced).toEqual({ min: 5, max: 6 });
    expect([hepItemCap("beginner"), hepItemCap("intermediate"), hepItemCap("advanced")]).toEqual([4, 5, 6]);
  });
  it("nível desconhecido recebe o teto mais conservador", () => {
    expect(hepItemCap(undefined)).toBe(4);
    expect(hepItemCap("expert")).toBe(4);
  });
  it("a diretriz enviada à IA leva os números, o aquecimento, a mobilidade e a cadeia cinética", () => {
    expect(EXERCISE_PRESCRIPTION_POLICY).toContain("4–5 exercícios");
    expect(EXERCISE_PRESCRIPTION_POLICY).toContain("5–6 exercícios (nunca mais de 7)");
    expect(EXERCISE_PRESCRIPTION_POLICY).toContain("aquecimento específico");
    expect(EXERCISE_PRESCRIPTION_POLICY).toContain("mobilidade associado");
    expect(EXERCISE_PRESCRIPTION_POLICY).toContain("CADEIA CINÉTICA");
    expect(EXERCISE_PRESCRIPTION_POLICY).not.toContain("Mais avançado NÃO significa mais exercícios");
  });
});
