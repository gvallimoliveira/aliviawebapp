import { describe, expect, it } from "vitest";
import { MACRO_PHASES } from "@/lib/periodization";
import { currentStepsPhase } from "@/lib/recordSummary";
import { STEPS_MAINTENANCE, STEPS_STEPS, isStalledStep, patientStepsView, stepsForMacroPhase, stepsPatientLabel, stepsStepLabel, suggestStepsStep } from "@/lib/stepsPhase";

const row = (over: Record<string, unknown> = {}) => ({ kind: "professional", provider_id: "p1", step: "4", discharged: false, marked_at: "2026-12-01T12:00:00Z", ...over });

describe("os 6 degraus do STEPS", () => {
  it("nome técnico, nome de leigo e frase do painel são os decididos pelo Guilherme", () => {
    const expected = [
      ["Controle de dor e inflamação", "Acalmar a dor", "O foco agora é reduzir a dor e a irritação, com movimento orientado e sem forçar."],
      ["Reparo e cicatrização tecidual", "Proteger e recuperar o tecido", "O foco é dar condições para o tecido se recuperar, com carga leve e controlada."],
      ["Mobilidade e flexibilidade", "Recuperar o movimento", "O foco é devolver a amplitude e a liberdade de movimento."],
      ["Força e controle motor geral", "Ganho de força", "O foco é reconstruir a força e a tolerância ao esforço, aumentando a carga aos poucos."],
      ["Força e controle específico", "Força para a sua atividade", "O foco é preparar o corpo para as exigências da sua rotina, trabalho ou esporte."],
      ["Retorno à atividade e alta", "Volta às atividades", "O foco é voltar ao que você fazia com segurança, rumo à alta."],
    ];
    expect(STEPS_STEPS.map((s) => [s.technical.pt, s.lay.pt, s.focus.pt])).toEqual(expected);
    expect(STEPS_STEPS.map((s) => s.step)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(STEPS_MAINTENANCE.focus.pt).toBe("Sem queixa ativa no momento: o foco é manter o que você conquistou e prevenir novas lesões.");
  });

  it("todo degrau tem os três idiomas", () => {
    for (const s of [...STEPS_STEPS, STEPS_MAINTENANCE]) for (const part of [s.technical, s.lay, s.focus]) for (const lang of ["pt", "en", "es"] as const) expect(part[lang]).toBeTruthy();
  });
});

describe("degrau do STEPS no painel do paciente", () => {
  it("mostra o nome de leigo com a posição n/6", () => {
    expect(patientStepsView(row() as any, "pt")).toMatchObject({ key: "professional:p1", title: "Ganho de força", position: 4, total: 6, discharged: false, markedAt: "2026-12-01T12:00:00Z" });
    expect(stepsPatientLabel("4")).toBe("Ganho de força · 4/6");
  });

  it("sem degrau escolhido, ou com valor desconhecido, o paciente não vê nada", () => {
    expect(patientStepsView(row({ step: null }) as any)).toBeNull();
    expect(patientStepsView(row({ step: "Hipertrofia e força" }) as any)).toBeNull(); // fase do macrociclo nunca chega ao paciente
  });

  it("acompanhamento e prevenção aparece sem número e sem barra", () => {
    const v = patientStepsView(row({ step: "maintenance" }) as any, "pt");
    expect(v).toMatchObject({ title: "Acompanhamento e prevenção", position: null, total: null });
    expect(v?.focus).toContain("prevenir");
  });

  it("alta aparece como alta, sem posição", () => {
    expect(patientStepsView(row({ discharged: true, step: null }) as any, "pt")).toMatchObject({ title: "Alta", discharged: true, position: null });
  });

  it("nenhum texto do paciente promete prazo ou resultado", () => {
    for (const s of [...STEPS_STEPS, STEPS_MAINTENANCE]) expect(`${s.lay.pt} ${s.focus.pt}`).not.toMatch(/semana|dias|prazo|cura|garant/i);
  });
});

describe("relação com o macrociclo: só sugestão", () => {
  it("cada fase do macrociclo aponta o degrau equivalente", () => {
    const by = Object.fromEntries(MACRO_PHASES.map((p) => [p.key, stepsForMacroPhase(p.name)]));
    expect(by).toEqual({ healing: ["1", "2"], hypertrophy: ["4"], power: ["5"], rts: ["6"] });
  });

  it("o degrau 3 não tem fase equivalente e fase com nome próprio não sugere nada", () => {
    expect(MACRO_PHASES.some((p) => stepsForMacroPhase(p.name).includes("3"))).toBe(false);
    expect(stepsForMacroPhase("Temporada 2026 – 200 m")).toEqual([]);
    expect(stepsForMacroPhase(null)).toEqual([]);
  });
});

describe("sugestão pela avaliação e alerta de degrau parado", () => {
  it("só dor 6 ou mais sugere o degrau 1; prevenção sugere acompanhamento; dor não medida não sugere", () => {
    expect(suggestStepsStep({ pain_score: 6 })).toBe("1");
    expect(suggestStepsStep({ pain_score: 5 })).toBeNull();
    expect(suggestStepsStep({ pain_score: 8, anamnesis_data: { assessmentPurpose: "prevention" } })).toBe("maintenance");
    expect(suggestStepsStep({ pain_score: null })).toBeNull();
    expect(suggestStepsStep(null)).toBeNull();
  });

  it("degrau parado a partir de 4 semanas; acompanhamento e prevenção nunca alarma", () => {
    expect(isStalledStep("4", 4)).toBe(true);
    expect(isStalledStep("4", 3)).toBe(false);
    expect(isStalledStep("maintenance", 30)).toBe(false);
  });
});

describe("resumo do prontuário usa o mesmo degrau", () => {
  it("mostra o degrau do plano, não a fase do macrociclo", () => {
    expect(currentStepsPhase([], { status: "active", steps_step: "4" })?.name).toBe("4 · Força e controle motor geral");
    expect(stepsStepLabel("maintenance")).toBe("Acompanhamento e prevenção");
  });
  it("alta prevalece e plano sem degrau fica sem linha", () => {
    expect(currentStepsPhase([], { status: "completed", steps_step: "4" })?.name).toBe("Alta");
    expect(currentStepsPhase([], { status: "active" })).toBeNull();
  });
});
