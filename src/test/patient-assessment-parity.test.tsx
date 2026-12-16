import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

const rpc = vi.fn();
const from = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), from: (...a: unknown[]) => from(...a), storage: { from: () => ({ createSignedUrl: async () => ({ data: null }) }) } } }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "pt", t: (k: string) => k }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));

import AssessmentSummaryView from "@/components/assessment/AssessmentSummaryView";
import { resolveAssessmentBranding } from "@/lib/resolveAssessmentBranding";
import { seniorFrontPage, seniorReportSection } from "@/lib/seniorPresentation";

// Dados fictícios no formato de uma avaliação 60+ concluída em consulta.
const anamnesis = {
  assessmentPurpose: "prevention", sex: "anamnesis.sex.male", birthDate: "1940-01-01",
  medications: "Remédio A 10mg, Remédio B, Remédio C, Remédio D, Remédio E, Remédio F",
  strengthTable: [{ movement: "Preensão manual", leftValue: "17.0", rightValue: "19.4", unit: "kgf" }],
  senior: {
    completedAt: "2026-12-15T12:00:00Z", sex: "male",
    answers: { falls12m: "4_plus", unsteady: "sometimes", sarcfAssist: "some", sarcfClimb: "some", sarcfRise: "some", sarcfStrength: "some", respondent: "family", relation: "daughter", hearing: "no", vision: "no" },
    exam: { balance: { feetTogether: 10, semiTandem: 10 }, lyingBp: { sys: 127, dia: 85 }, standing1Bp: { sys: 126, dia: 94 }, orthoSymptoms: true, sts5: { seconds: 17.6, usedArms: true }, tug: { seconds: 19.6, aid: "none" } },
  },
};
const assessment = {
  id: "00000000-0000-0000-0000-0000000000a1", type: "professional", status: "completed", created_at: "2026-12-15T12:00:00Z",
  patient_name: "Paciente Fictício", professional_id: "p1", pain_regions: [], pain_score: null, anamnesis_data: anamnesis, test_results: [],
  diagnosis: { hypothesis: "Acompanhamento preventivo", clinicalImpression: { overview: "Texto do fisioterapeuta.", therapeuticObjectives: ["fortalecimento"] } },
};
const view = (patient: boolean) => render(<AssessmentSummaryView assessment={assessment} onDownloadPdf={() => {}} onShareWhatsApp={() => {}} patientOfCareTeam={patient} professionalContext={false} />);

describe("resumo da avaliação 60+ no painel do paciente", () => {
  it("mostra os mesmos indicadores, medidas e domínios que o laudo imprime", () => {
    view(true);
    const text = screen.getByTestId("senior-summary-section").textContent || "";
    for (const i of seniorFrontPage(anamnesis, "pt").indicators) expect(text).toContain(i.label);
    const section = seniorReportSection(anamnesis, "pt");
    for (const r of section.rows) { expect(text).toContain(r.label); expect(text).toContain(r.value); }
    for (const d of section.domains) expect(text).toContain(d.text);
    expect(screen.getAllByTestId("senior-summary-domain")).toHaveLength(section.domains.length);
  });
  it("quedas, TUG, tandem pendente e pressão em pé aparecem; domínio sem dado e soma do equilíbrio não", () => {
    view(true);
    const text = screen.getByTestId("senior-summary-section").textContent || "";
    expect(screen.getByTestId("senior-summary-indicator-falls").textContent).toContain("4+");
    expect(text).toContain("19,6");
    expect(text).toContain("Conclusão pendente");
    expect(text).toContain("126/94 mmHg");
    expect(text).toContain("Polifarmácia (6 medicamentos listados)");
    expect(text).not.toMatch(/não avaliado/i);
    expect(text).not.toContain("20 s");
  });
  it("paciente lê a avaliação clínica do fisioterapeuta e a força; o profissional não ganha esse bloco duplicado", () => {
    const patient = view(true);
    expect(screen.getByTestId("patient-clinical-impression").textContent).toContain("Texto do fisioterapeuta.");
    expect(screen.getByTestId("summary-strength")).toBeTruthy();
    patient.unmount();
    view(false);
    expect(screen.queryByTestId("patient-clinical-impression")).toBeNull();
  });
});

describe("emissor do PDF baixado pelo paciente", () => {
  const noRow = { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) };
  beforeEach(() => { rpc.mockReset(); from.mockReset(); from.mockReturnValue(noRow); localStorage.setItem("aliv:autosign-pdf", "1"); });
  it("usa o profissional da avaliação liberada, sem assinatura e sem trocar pelo cadastro de quem baixa", async () => {
    rpc.mockResolvedValue({ data: [{ full_name: "Fisio Exemplo", crefito: "000000-F", city: "Cidade", logo_url: null }] });
    const b = await resolveAssessmentBranding({ professionalId: "p1", userId: "patient-user", assessmentId: assessment.id });
    expect(rpc).toHaveBeenCalledWith("get_assessment_report_issuer", { _assessment_id: assessment.id });
    expect(b.responsibleProfessional).toMatchObject({ name: "Fisio Exemplo", city: "Cidade" });
    expect(b.responsibleProfessional?.signatureImageDataUrl).toBeUndefined();
    expect(from).toHaveBeenCalledTimes(1);
  });
  it("sem emissor legível o relatório segue sem responsável, nunca com o de quem baixa", async () => {
    rpc.mockResolvedValue({ data: [] });
    const b = await resolveAssessmentBranding({ professionalId: "p1", userId: "patient-user", assessmentId: assessment.id });
    expect(b.responsibleProfessional).toBeUndefined();
  });
});
