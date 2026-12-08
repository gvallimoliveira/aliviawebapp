import { describe, expect, it } from "vitest";
import { MACRO_PHASES } from "@/lib/periodization";
import { patientStepsView, stepsPhaseKey, suggestStepsPhaseName } from "@/lib/stepsPhase";

const row = (over: Record<string, unknown> = {}) => ({
  kind: "professional", provider_id: "p1", phase_name: "Hipertrofia e força",
  phase_position: 2, total_phases: 4, discharged: false, marked_at: null, ...over,
});

describe("fase STEPS do paciente", () => {
  it("toda fase padrão do macrociclo tem texto para o paciente", () => {
    for (const p of MACRO_PHASES) expect(stepsPhaseKey(p.name)).toBe(p.key);
  });

  it("mostra a fase marcada pelo profissional com posição", () => {
    const v = patientStepsView(row() as any, "pt");
    expect(v).toMatchObject({ key: "professional:p1", title: "Ganho de força", position: 2, total: 4, discharged: false });
    expect(v?.focus).toBeTruthy();
  });

  it("sem fase marcada o paciente não vê nada", () => {
    expect(patientStepsView(row({ phase_name: null, phase_position: null }) as any)).toBeNull();
    expect(patientStepsView(row({ phase_name: "  " }) as any)).toBeNull();
  });

  it("alta aparece como alta, sem posição", () => {
    const v = patientStepsView(row({ discharged: true, phase_name: null, phase_position: null }) as any, "pt");
    expect(v).toMatchObject({ title: "Alta", discharged: true, position: null });
  });

  it("fase renomeada pelo profissional aparece como escrita, sem explicação inventada", () => {
    const v = patientStepsView(row({ phase_name: "Pré-temporada" }) as any, "pt");
    expect(v).toMatchObject({ title: "Pré-temporada", focus: null });
  });
});

describe("sugestão de fase ao profissional", () => {
  it("só dor 6 ou mais sugere a fase de proteção", () => {
    expect(suggestStepsPhaseName({ pain_score: 6 })).toBe(MACRO_PHASES[0].name);
    expect(suggestStepsPhaseName({ pain_score: 9 })).toBe(MACRO_PHASES[0].name);
    expect(suggestStepsPhaseName({ pain_score: 5 })).toBeNull();
  });

  it("prevenção e dor não medida ficam sem sugestão", () => {
    expect(suggestStepsPhaseName({ pain_score: null })).toBeNull();
    expect(suggestStepsPhaseName({ pain_score: 8, anamnesis_data: { assessmentPurpose: "prevention" } })).toBeNull();
    expect(suggestStepsPhaseName(null)).toBeNull();
  });
});
