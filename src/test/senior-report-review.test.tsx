import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { assessmentAge, balanceReading, gripFacts, medicationList } from "@/lib/assessmentFacts";
import { seniorReportSection, seniorFrontPage, seniorView } from "@/lib/seniorPresentation";
import { domainSynthesis, recordReferences, seniorMeasures } from "@/lib/seniorSynthesis";
import { readProfessionalPlan } from "@/lib/professionalPlan";
import { buildSeniorContext } from "../../supabase/functions/generate-clinical-impression/seniorContext";
import ProfessionalPlanFields from "@/components/dashboard/ProfessionalPlanFields";
import { useState } from "react";

const record = (exam: any = {}, answers: any = {}) => ({ senior: { answers, exam, completedAt: "2026-12-15T12:00:00Z", sex: "male" } });
describe("revisão do laudo 60+", () => {
  it("equilíbrio parcial não prova falha nem normalidade; tandem governa a conclusão", () => {
    expect(balanceReading({ feetTogether: 10, semiTandem: 10 })).toBe("incomplete");
    expect(balanceReading({ feetTogether: 10, semiTandem: 10, tandem: 9 })).toBe("attention");
    expect(balanceReading({ feetTogether: 10, semiTandem: 10, tandem: 10, oneLeg: 1 })).toBe("clear");
    expect(balanceReading({ feetTogether: 4 })).toBe("attention");
  });
  it("imprime só as posições testadas e não declara normalidade se falta tandem", () => {
    const rows = seniorReportSection(record({ balance: { feetTogether: 10, semiTandem: 10 } }), "pt").rows;
    const balance = rows.filter(r => r.label.includes("Equilíbrio"));
    expect(balance.map(r => [r.label, r.value])).toEqual([
      ["Equilíbrio · Pés juntos", "10 s"], ["Equilíbrio · Semi-tandem", "10 s"], ["Equilíbrio · Tandem", "Não testado"],
    ]);
    expect(balance[2].reading).toBe("");
    expect(balance.some(r => /sem registro|pendente/i.test(r.value + r.reading))).toBe(false);
    expect(balance.some(r => r.value.includes("20"))).toBe(false);
  });
  it("não sustentou os pés juntos e sustentou o semi-tandem: laudo e prontuário descrevem as duas posições", () => {
    const anamnesis = record({ balance: { feetTogether: 0, semiTandem: 10 } });
    const balance = seniorReportSection(anamnesis, "pt").rows.filter(r => r.label.includes("Equilíbrio"));
    expect(balance).toHaveLength(2);
    expect(balance[0]).toMatchObject({ label: "Equilíbrio · Pés juntos", value: "0 s", attention: true, reading: "sinal de atenção" });
    expect(balance[1]).toMatchObject({ label: "Equilíbrio · Semi-tandem", value: "10 s", attention: false, reading: "dentro da referência" });
    const card = seniorView(anamnesis, { lang: "pt", refs: recordReferences(anamnesis) }).measures.find(m => m.id === "balance")!;
    expect(card).toMatchObject({ measured: true, value: "0 s", attention: true, detail: "Semi-tandem 10 s", note: "Tandem não testado" });
  });
  it("duas posições sustentadas sem tandem: prontuário mostra a medida parcial, nunca não medido", () => {
    const anamnesis = record({ balance: { feetTogether: 10, semiTandem: 10 } });
    expect(seniorMeasures(anamnesis).find(m => m.id === "balance")).toMatchObject({ value: 10, stage: "semiTandem", partial: true, attention: false });
    const card = seniorView(anamnesis, { lang: "pt", refs: recordReferences(anamnesis) }).measures.find(m => m.id === "balance")!;
    expect(card).toMatchObject({ measured: true, label: "Equilíbrio em 4 posições · Semi-tandem", value: "10 s", detail: "Pés juntos 10 s", note: "Tandem não testado", attention: false });
  });
  it("relato em consulta entra na síntese e no laudo; o que ficou em branco continua oculto", () => {
    const anamnesis = record({ consult: { adlHelp: ["bath", "dress"], vision: "no", hearing: "yes" } });
    const status = Object.fromEntries(domainSynthesis(anamnesis).map(d => [d.domain, d.status]));
    expect(status).toMatchObject({ autonomy: "attention", senses: "attention", nutrition: "unassessed" });
    const labels = seniorReportSection(anamnesis, "pt").domains.map(d => d.label).join(" | ");
    expect(labels).toMatch(/Autonomia/);
    expect(labels).toMatch(/Sentidos/);
    expect(labels).not.toMatch(/Nutri|Aliment/);
  });
  it("preensão usa tentativas de cada mão, com média e melhor, sem inventar n de valor consolidado", () => {
    const r = gripFacts([{ movement: "Preensão manual", leftValue: "17", rightValue: "19.4", rightTrials: [{ value: "16.6" }, { value: "19.4" }] }])[0];
    expect(r.left).toMatchObject({ count: null, mean: null, registered: 17 });
    expect(r.right).toMatchObject({ values: [16.6, 19.4], count: 2, mean: 18, best: 19.4 });
  });
  it("domínios sem dados ficam ocultos mesmo quando outro teste foi feito", () => {
    const section = seniorReportSection(record({ tug: { seconds: 19.6 } }), "pt");
    expect(section.domains.map(d => d.label)).not.toContain("Fragilidade");
    expect(section.domains.map(d => d.label)).not.toContain("Ambiente e apoio");
    expect(section.domains.some(d => /não avaliado/i.test(d.text))).toBe(false);
  });
  it("PA ausente com quedas aparece não realizada; pressão registrada aparece com sintomas", () => {
    expect(seniorReportSection(record({}, { falls12m: "4_plus" }), "pt").rows.find(r => r.label === "PA deitado e em pé")?.value).toBe("Não realizada");
    const row = seniorReportSection(record({ lyingBp: { sys: 127, dia: 85 }, standing1Bp: { sys: 126, dia: 94 }, orthoSymptoms: true }), "pt").rows.find(r => r.label === "PA deitado e em pé");
    expect(row?.value).toContain("127/85");
    expect(row?.value).toContain("126/94");
    expect(row?.attention).toBe(true);
  });
  it("conta lista sem confundir vírgula decimal com um remédio novo", () => {
    const meds = "A 225mg, B, C, D, E 8,5mg, F,";
    expect(medicationList(meds)).toHaveLength(6);
    const section = seniorReportSection({ ...record(), medications: meds }, "pt");
    expect(section.domains.some(d => d.text.includes("Polifarmácia (6 medicamentos listados)"))).toBe(true);
  });
  it("idade é a do dia da avaliação, sem aniversário antecipado", () => {
    expect(assessmentAge("1938-03-03", "2026-12-15")).toBe(88);
    expect(assessmentAge("1938-03-03", "2026-03-02")).toBe(87);
    expect(assessmentAge("1938-02-31", "2026-12-15")).toBeNull();
  });
  it("indicadores priorizam quedas e função, nunca assimetria; impressão recebe o 60+", () => {
    const an = { ...record({ tug: { seconds: 19.6 }, sts5: { seconds: 17.6, usedArms: true } }, { falls12m: "4_plus", sarcfStrength: "some", sarcfAssist: "some", sarcfRise: "some", sarcfClimb: "some" }), strengthTable: [{ movement: "Preensão manual", leftValue: "17", rightValue: "19.4" }] };
    const front = seniorFrontPage(an, "pt");
    expect(front.indicators.map(i => i.key)).toEqual(["falls", "tug", "sts5", "grip", "sarcf"]);
    expect(front.summary).toContain("Rastreio de quedas positivo");
    const context = buildSeniorContext(an);
    expect(context).toContain('"sarcf":6');
    expect(context).toContain('"seconds":19.6');
    expect(context).toContain('"falls12m":"4_plus"');
    expect(context).toContain('"count":null');
  });
  it("plano limita a três metas e não escolhe fase sem a decisão do profissional", () => {
    expect(readProfessionalPlan({ goals: Array.from({ length: 5 }, (_, i) => ({ goal: `Meta ${i}`, test: "TUG" })) }).goals).toHaveLength(3);
    expect(readProfessionalPlan({}).phase).toBe("");
    expect(readProfessionalPlan({ phase: "inferida automaticamente" }).phase).toBe("");
  });
  it("posições diferentes não viram uma comparação enganosa de equilíbrio", async () => {
    const { seniorComparison } = await import("@/lib/seniorSynthesis");
    const rows = seniorComparison(record({ balance: { feetTogether: 4 } }), record({ balance: { feetTogether: 10, semiTandem: 10, tandem: 4 } }));
    expect(rows.find(r => r.id === "balance")?.trend).toBeNull();
  });
  it("plano permite anotar uma meta com teste e manter fase vazia", () => {
    function Harness() { const [p, setP] = useState({ goals: [] } as ReturnType<typeof readProfessionalPlan>); return <ProfessionalPlanFields value={p} onChange={setP} language="pt" />; }
    render(<Harness />);
    fireEvent.click(screen.getByText("Plano · opcional"));
    fireEvent.click(screen.getByRole("button", { name: "Adicionar meta" }));
    fireEvent.change(screen.getByLabelText("Meta funcional 1"), { target: { value: "Levantar sem apoio" } });
    fireEvent.change(screen.getByLabelText("Teste de acompanhamento 1"), { target: { value: "Sentar e levantar 5x" } });
    expect(screen.getByLabelText("Meta funcional 1")).toHaveValue("Levantar sem apoio");
    expect(screen.getByLabelText("Fase do plano")).toHaveValue("");
  });
});