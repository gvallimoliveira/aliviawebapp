import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { KATZ_DEF, LAWTON_DEF, bpReading, instrumentScore, meemTotal } from "@/lib/seniorInstruments";
import { cleanExam, examSignals, meemReading } from "@/lib/seniorModule";
import { seniorReportSection } from "@/lib/seniorPresentation";
import { generalStateSentence } from "@/constants/seniorExamTexts";
import SeniorSummarySection from "@/components/assessment/SeniorSummarySection";

const record = (exam: any = {}, answers: any = {}, sex = "female") => ({ senior: { answers, exam, completedAt: "2026-12-15T12:00:00Z", sex } });
const all = (def: typeof KATZ_DEF, value: string) => Object.fromEntries(def.items.map((i) => [i.id, value]));
const MEEM_FULL = { timeOrientation: 5, placeOrientation: 5, registration: 3, attention: 3, recall: 2, language: 5, praxis: 1 };

describe("60+: sinais vitais, estado geral e instrumentos", () => {
  it("Katz soma de 0 a 6 e só com os 6 itens respondidos", () => {
    expect(instrumentScore(KATZ_DEF, { bath: "independent", dress: "dependent" })).toMatchObject({ answered: 2, total: null, band: null });
    expect(instrumentScore(KATZ_DEF, all(KATZ_DEF, "independent"))).toMatchObject({ total: 6, max: 6, band: "independent" });
    expect(instrumentScore(KATZ_DEF, { ...all(KATZ_DEF, "independent"), bath: "dependent", dress: "dependent" })).toMatchObject({ total: 4, band: "moderate" });
    expect(instrumentScore(KATZ_DEF, all(KATZ_DEF, "dependent"))).toMatchObject({ total: 0, band: "severe" });
  });

  it("Lawton lê itens, pontos e faixas da definição, então outra versão troca só os dados", () => {
    expect(instrumentScore(LAWTON_DEF, all(LAWTON_DEF, "independent"))).toMatchObject({ total: 21, min: 7, max: 21, band: "independent" });
    expect(instrumentScore(LAWTON_DEF, { ...all(LAWTON_DEF, "independent"), money: "partial" })).toMatchObject({ total: 20, band: "partial" });
    const other = { ...LAWTON_DEF, items: [...LAWTON_DEF.items, { id: "laundry", levels: LAWTON_DEF.items[0].levels }], bands: [{ id: "independent", min: 24, max: 24 }, { id: "partial", min: 9, max: 23 }, { id: "dependent", min: 8, max: 8 }] };
    expect(instrumentScore(other, all(other, "independent"))).toMatchObject({ total: 24, max: 24, band: "independent" });
  });

  it("MEEM soma os sete domínios (0 a 30) e lê o resultado pela escolaridade", () => {
    expect(meemTotal({ timeOrientation: 5, recall: 2 })).toEqual({ filled: 2, total: null });
    expect(meemTotal(MEEM_FULL).total).toBe(24);
    const exam = cleanExam({ cognitive: { domains: MEEM_FULL, schoolingYears: 3 } });
    expect(exam.cognitive).toMatchObject({ instrument: "meem", score: 24 });
    expect(meemReading(exam)).toEqual({ score: 24, cut: 25, attention: true });
    expect(meemReading(cleanExam({ cognitive: { domains: MEEM_FULL, schoolingYears: 0 } }))).toEqual({ score: 24, cut: 20, attention: false });
    // Sem escolaridade não há corte nem sinal.
    expect(meemReading(cleanExam({ cognitive: { domains: MEEM_FULL } }))).toEqual({ score: 24, cut: null, attention: false });
    expect(examSignals(cleanExam({ cognitive: { domains: MEEM_FULL } })).some((s) => s.id === "meem")).toBe(false);
  });

  it("estado geral vira frase só com o que foi marcado, com concordância pelo sexo", () => {
    const g = { lucid: true, verbal: true, acyanotic: true, breathing: "eupneic", ventilation: "room_air" } as const;
    expect(generalStateSentence(g, "female", "pt")).toBe("Paciente lúcida e orientada, com boa comunicação verbal, acianótica, eupneica e ventilando em ar ambiente.");
    expect(generalStateSentence(g, "male", "pt")).toBe("Paciente lúcido e orientado, com boa comunicação verbal, acianótico, eupneico e ventilando em ar ambiente.");
    expect(generalStateSentence({}, "female", "pt")).toBe("");
    expect(cleanExam({ general: { lucid: false, cough: "maybe" } as any }).general).toBeUndefined();
  });

  it("PA de repouso descreve a medida e nunca rotula", () => {
    const range = { sysMin: 90, sysMax: 140, diaMax: 90 };
    expect(bpReading({ sys: 120, dia: 80 }, range)).toBe("within");
    expect(bpReading({ sys: 160, dia: 95 }, range)).toBe("outside");
    expect(bpReading({ sys: 120 }, range)).toBeNull();
    const within = seniorReportSection(record({ restBp: { sys: 120, dia: 80 }, rr: 16 }), "pt").exam.rows[0];
    expect(within.value).toBe("PA 120/80 mmHg · FR 16 irpm");
    expect(within.reading).toBe("PA dentro da faixa de referência no momento da aferição");
    const outside = seniorReportSection(record({ restBp: { sys: 160, dia: 95 } }), "pt").exam.rows[0];
    expect(outside.value).toBe("PA 160/95 mmHg");
    expect(`${outside.reading} ${outside.value}`).not.toMatch(/normotens|hipertens/i);
    expect(outside.reading).toBe("");
  });

  it("o que não foi preenchido não aparece no relatório", () => {
    const empty = seniorReportSection(record({ tug: { seconds: 11 } }), "pt");
    expect(empty.exam.rows).toEqual([]);
    expect(empty.exam.notes).toEqual([]);
    expect(empty.rooms.items).toEqual([]);
    const some = seniorReportSection(record({ rooms: { bathroom: " Sem barras de apoio no box. ", bedroom: "  " }, katz: { bath: "independent" } }), "pt");
    expect(some.rooms.items).toEqual([{ label: "Banheiro", text: "Sem barras de apoio no box." }]);
    // Katz incompleto não tem soma, então não entra.
    expect(some.exam.rows).toEqual([]);
  });

  it("paciente e família não veem MEEM, humor nem o vocabulário do exame físico; o profissional vê", () => {
    const anamnesis = record({
      restBp: { sys: 120, dia: 80 }, general: { lucid: true, acyanotic: true }, auscultation: "Murmúrio vesicular presente.",
      cognitive: { domains: MEEM_FULL, schoolingYears: 3 }, katz: { ...all(KATZ_DEF, "independent"), bath: "dependent" }, rooms: { bathroom: "Tapete solto." },
    });
    const domains = seniorReportSection(anamnesis, "pt").domains;
    expect(domains.find((d) => d.label === "Autonomia")).toMatchObject({ text: "Katz: independente em 5 de 6 atividades básicas", clinicalOnly: true });
    expect(domains.find((d) => d.label === "Humor e cognição")).toMatchObject({ clinicalOnly: true });
    const { unmount } = render(<SeniorSummarySection anamnesis={anamnesis} language="pt" audience="patient" />);
    expect(screen.getByText(/PA 120\/80 mmHg/)).toBeInTheDocument();
    expect(screen.getByText("Ambiente da casa")).toBeInTheDocument();
    expect(screen.getByText("Tapete solto.")).toBeInTheDocument();
    expect(screen.queryByText(/MEEM/)).toBeNull();
    expect(screen.queryByText(/acianótica/i)).toBeNull();
    expect(screen.queryByText(/Murmúrio/)).toBeNull();
    expect(screen.queryByText(/Katz/)).toBeNull();
    unmount();
    render(<SeniorSummarySection anamnesis={anamnesis} language="pt" audience="professional" />);
    expect(screen.getByText("24/30")).toBeInTheDocument();
    expect(screen.getByText("Paciente lúcida e orientada e acianótica.")).toBeInTheDocument();
    expect(screen.getByText("Murmúrio vesicular presente.")).toBeInTheDocument();
    expect(screen.getByText("Katz (AVD básicas)")).toBeInTheDocument();
  });
});
