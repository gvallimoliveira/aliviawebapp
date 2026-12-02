import { describe, expect, it, vi } from "vitest";
import { writeFileSync } from "node:fs";
import jsQR from "jsqr";

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, from: mocks.from, storage: { from: vi.fn() } } }));

import { exerciseVideoLinks, isGuidanceItem, primaryExerciseVideoLink } from "@/lib/exerciseVideoLinks";
import { qrModules } from "@/lib/qrMatrix";
import { resolveAssessmentBranding } from "@/lib/resolveAssessmentBranding";
import { generateAssessmentPdfBlob, generateBasicReportPdfBlob } from "@/utils/generatePdf";

const decode = (text: string) => {
  const m = qrModules(text);
  const scale = 4, quiet = 4, size = (m.length + quiet * 2) * scale;
  const px = new Uint8ClampedArray(size * size * 4).fill(255);
  m.forEach((row, r) => row.forEach((dark, c) => {
    if (!dark) return;
    for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
      const i = (((r + quiet) * scale + y) * size + (c + quiet) * scale + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = 0;
    }
  }));
  return jsQR(px, size, size)?.data;
};

describe("orientações não recebem vídeo", () => {
  it("trata protocolo de retorno à corrida como orientação, mesmo rotulado como fortalecimento", () => {
    const item = { name: "Protocolo intervalado de caminhada e trote no plano", category: "strengthening", searchQueryPro: "walk run protocol physiotutors", searchQueryShorts: "trote caminhada shorts" };
    expect(isGuidanceItem(item)).toBe(true);
    expect(exerciseVideoLinks(item)).toEqual([]);
    expect(primaryExerciseVideoLink(item)).toBeNull();
    expect(primaryExerciseVideoLink({ name: "Retorno gradual à corrida" })).toBeNull();
    expect(primaryExerciseVideoLink({ name: "Qualquer nome", category: "guidance", searchQueryPro: "x physiotutors" })).toBeNull();
  });
  it("mantém o vídeo dos movimentos, inclusive os que citam caminhada ou corrida", () => {
    for (const name of ["RDL unilateral com apoio suave da ponta do pé", "Caminhada lateral com elástico", "Corrida estacionária", "Ponte de glúteo"]) {
      expect(isGuidanceItem({ name, category: "stability" })).toBe(false);
      expect(primaryExerciseVideoLink({ name })).toContain("youtube.com/results");
    }
  });
});

describe("QR code do exercício", () => {
  it("leva exatamente ao mesmo endereço do link clicável", () => {
    const url = primaryExerciseVideoLink({ name: "RDL", searchQueryPro: "single leg romanian deadlift toe support physiotutors", searchQueryShorts: "stiff unilateral apoio ponta do pé shorts" })!;
    expect(decode(url)).toBe(url);
    const accented = primaryExerciseVideoLink({ name: "Elevação de panturrilha unilateral com joelho estendido" })!;
    expect(decode(accented)).toBe(accented);
  });
});

describe("responsável técnico na autoavaliação", () => {
  it("usa só nome e CREFITO da plataforma, sem assinatura e sem consultar a conta de quem baixa", async () => {
    const b = await resolveAssessmentBranding({ userId: "pro-com-assinatura", selfAssessment: true });
    expect(b.responsibleProfessional).toEqual({ name: "Guilherme Vallim de Oliveira", crefito: "359566-F", platformResponsible: true });
    expect(b.responsibleProfessional?.signatureImageDataUrl).toBeUndefined();
    expect(b.professionalLogoUrl).toBeUndefined();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});

it("gera os relatórios de conferência (QR, orientação sem vídeo, responsável sem assinatura)", async () => {
  const save = async (blob: Blob, name: string) => {
    const buf = await new Promise<ArrayBuffer>((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result as ArrayBuffer); r.onerror = rej; r.readAsArrayBuffer(blob); });
    expect(buf.byteLength).toBeGreaterThan(5000);
    writeFileSync(`/tmp/${name}.pdf`, Buffer.from(buf));
  };
  const responsibleProfessional = { name: "Guilherme Vallim de Oliveira", crefito: "359566-F", platformResponsible: true };
  const ex = (name: string, extra: Record<string, string> = {}) => ({ name, description: "Em pé sobre a perna esquerda levemente flexionada, incline o tronco à frente dobrando o quadril e projetando a outra perna para trás. Mantenha coluna neutra. Descanse 60s.", sets: "3", reps: "8 repetições por lado", frequency: "2-3x por semana", category: "stability", ...extra });
  const phase = (id: string) => ({ id, duration: "2 semanas", goal: "Dados fictícios", focus: "Validação", exercises: [
    ex("RDL unilateral com apoio suave da ponta do pé", { searchQueryPro: "single leg rdl toe support physiotutors", searchQueryShorts: "rdl unilateral shorts" }),
    ex("Protocolo intervalado de caminhada e trote no plano", { category: "strengthening", searchQueryPro: "walk run protocol physiotutors" }),
    ex("Ponte de glúteo"),
  ] });
  await save(await generateAssessmentPdfBlob({ language: "pt", userName: "Paciente fictício", diagnosis: { hypothesis: "Dados fictícios", summary: "Validação.", confidence: "high", disclaimer: "Dados fictícios." }, treatmentPlan: { phases: [phase("short_term"), phase("medium_term")], generalGuidelines: ["Dados fictícios."] }, responsibleProfessional } as unknown as Parameters<typeof generateAssessmentPdfBlob>[0]), "report-qr-qa");
  await save(await generateBasicReportPdfBlob({ language: "pt", patientName: "Paciente fictício", diagnosis: { hypothesis: "Dados fictícios", summary: "Validação.", confidence: "high", disclaimer: "Dados fictícios." }, responsibleProfessional } as unknown as Parameters<typeof generateBasicReportPdfBlob>[0]), "report-basic-qa");
}, 30000);
