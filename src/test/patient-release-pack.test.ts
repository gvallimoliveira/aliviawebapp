import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));

import { cautiousViolation, exerciseRejection, irritabilitySignals, isCautiousDose, validatePatientPlan } from "../../supabase/functions/_shared/patient-prescription";
import { patientExerciseVideoLink } from "@/lib/exerciseVideoLinks";
import { shortenVideoLinks, videoDestination } from "@/lib/videoShortLinks";
import { patientStopRule, selfReportNote, videoSearchNotice } from "@/constants/patientPlanTexts";

const calm = { painScore: 3, painNightWaking: "anamnesis.night_waking.no", painSettleTime: "anamnesis.settle_time.minutes", painEasilyProvoked: "anamnesis.easily_provoked.no" };

describe("irritabilidade alta e dose cautelosa", () => {
  it("qualquer um dos três sinais basta, mesmo com EVA baixa", () => {
    for (const change of [
      { painNightWaking: "anamnesis.night_waking.sometimes" },
      { painNightWaking: "anamnesis.night_waking.frequent" },
      { painSettleTime: "anamnesis.settle_time.over_1h" },
      { painEasilyProvoked: "anamnesis.easily_provoked.yes" },
    ]) {
      const a = { ...calm, painScore: 2, ...change };
      expect(irritabilitySignals(a).high).toBe(true);
      expect(isCautiousDose(a)).toBe(true);
    }
  });
  it("sem sinais e EVA abaixo de 6 não é cautelosa; até 1 hora não conta como alta", () => {
    expect(irritabilitySignals(calm).high).toBe(false);
    expect(isCautiousDose(calm)).toBe(false);
    expect(isCautiousDose({ ...calm, painSettleTime: "anamnesis.settle_time.up_to_1h" })).toBe(false);
  });
  it("EVA 6 ou mais, EVA ausente ou pergunta sem resposta (avaliação antiga) mantêm a cautela", () => {
    expect(isCautiousDose({ ...calm, painScore: 6 })).toBe(true);
    expect(isCautiousDose({ ...calm, painScore: undefined })).toBe(true);
    expect(isCautiousDose({ painScore: 2, painNightWaking: "anamnesis.night_waking.no" })).toBe(true);
    expect(isCautiousDose(null)).toBe(true);
  });
});

describe("validador da dose cautelosa (sem IA)", () => {
  const ok = { category: "strengthening", sets: "2", effortRpe: 4, regression: "Reduza a amplitude.", monitoring24h: "Observe no dia seguinte." };
  it("rejeita impacto, salto, corrida, carga axial alta e carga em fim de amplitude", () => {
    const cases: [string, string, string][] = [
      ["Saltos no caixote", "", "jump"],
      ["Pliometria leve", "", "jump"],
      ["Trote leve na esteira", "", "running"],
      ["Protocolo de retorno à corrida", "", "running"],
      ["Exercício aeróbico", "Atividade de alto impacto por 10 minutos.", "impact"],
      ["Agachamento com barra", "", "high_axial_load"],
      ["Levantamento terra", "", "high_axial_load"],
      ["Ponte", "Use carga pesada.", "high_axial_load"],
      ["Alongamento de isquiotibiais", "Sustente no fim da amplitude com carga.", "end_range_load"],
      ["Agachamento profundo", "", "end_range_load"],
    ];
    for (const [name, description, category] of cases) {
      expect(cautiousViolation({ name, description }), name).toBe(category);
      expect(exerciseRejection({ ...ok, name, description }, null, true)).toContain("dose cautelosa");
    }
  });
  it("aceita exercícios leves e frases que proíbem em vez de prescrever", () => {
    for (const e of [
      { name: "Isometria de quadríceps sentado", description: "Contraia sem dor, sem saltos e sem correr. Evite carga alta." },
      { name: "Ponte de glúteo", description: "Movimento de baixo impacto em amplitude confortável." },
      { name: "Elevação de panturrilha com apoio", description: "Suba devagar; não vá ao fim da amplitude." },
      { name: "Caminhada lateral com elástico leve", description: "Passos curtos." },
    ]) {
      expect(cautiousViolation(e), e.name).toBeNull();
      expect(exerciseRejection({ ...ok, ...e }, null, true)).toBeNull();
    }
  });
  it("só vale para a fase inicial e só no modo cauteloso", () => {
    const jump = { ...ok, name: "Saltos no caixote" };
    const plan = (short: unknown[], medium: unknown[]) => ({ phases: [{ id: "short_term", exercises: short }, { id: "medium_term", exercises: medium }, { id: "long_term", exercises: [] }] });
    expect(() => validatePatientPlan(plan([jump], []), null, true)).toThrow("dose cautelosa");
    expect(() => validatePatientPlan(plan([jump], []), null, false)).not.toThrow();
    expect(() => validatePatientPlan(plan([{ ...ok, name: "Ponte" }], [jump]), null, true)).not.toThrow();
  });
});

describe("vídeo no fluxo do paciente", () => {
  it("endereço direto curado vem antes da busca", () => {
    const l = patientExerciseVideoLink({ name: "Ponte de glúteo", videoUrl: "https://www.youtube.com/watch?v=abc", searchQueryPro: "glute bridge physiotutors" });
    expect(l).toEqual({ kind: "direct", url: "https://www.youtube.com/watch?v=abc", target: "https://www.youtube.com/watch?v=abc" });
  });
  it("busca em português pelo nome, sem nome de canal", () => {
    const l = patientExerciseVideoLink({ name: "Ponte de glúteo", searchQueryPro: "glute bridge physiotutors", searchQueryShorts: "ponte glúteo shorts" })!;
    expect(l.kind).toBe("search");
    expect(l.target).toBe("Ponte de glúteo exercício fisioterapia");
    expect(decodeURIComponent(l.url)).toBe("https://www.youtube.com/results?search_query=Ponte de glúteo exercício fisioterapia");
  });
  it("nunca mostra physiotutors, nem em plano antigo sem nome", () => {
    for (const e of [
      { name: "Glute bridge PhysioTutors", searchQueryPro: "glute bridge physiotutors" },
      { searchQueryPro: "glute bridge physiotutors" },
      { name: "", searchQuery: "ponte physio tutors" },
    ]) expect(JSON.stringify(patientExerciseVideoLink(e)).toLowerCase()).not.toMatch(/physio\s*tutors/);
  });
  it("orientação continua sem vídeo", () => {
    expect(patientExerciseVideoLink({ name: "Retorno gradual à corrida" })).toBeNull();
    expect(patientExerciseVideoLink({ name: "Algo", category: "guidance" })).toBeNull();
  });
});

describe("endereço curto do vídeo", () => {
  const link = patientExerciseVideoLink({ name: "Ponte de glúteo" })!;
  it("usa aliviawebapp.com.br/v/<id> e pula orientações", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: ["a1b2c3d"], error: null });
    expect(await shortenVideoLinks([null, link])).toEqual([null, "https://aliviawebapp.com.br/v/a1b2c3d"]);
    expect(mocks.rpc).toHaveBeenCalledWith("register_video_links", { _items: [{ kind: "search", target: link.target }] });
  });
  it("cai no destino original quando o registro falha", async () => {
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: "x" } });
    expect(await shortenVideoLinks([link])).toEqual([link.url]);
    mocks.rpc.mockRejectedValueOnce(new Error("offline"));
    expect(await shortenVideoLinks([link])).toEqual([link.url]);
  });
  it("só redireciona para busca no YouTube ou endereço de vídeo conhecido", () => {
    expect(videoDestination("search", "ponte exercício")).toBe("https://www.youtube.com/results?search_query=ponte%20exerc%C3%ADcio");
    expect(videoDestination("direct", "https://youtu.be/abc")).toBe("https://youtu.be/abc");
    expect(videoDestination("direct", "https://evil.example/x")).toBeNull();
    expect(videoDestination("direct", "javascript:alert(1)")).toBeNull();
  });
});

describe("textos fixos da plataforma", () => {
  it("mantém a redação pedida em português", () => {
    expect(patientStopRule("pt")).toBe("Se a dor aumentar mais de 2 pontos durante o exercício ou não voltar ao nível de antes em 24 horas, volte para a versão mais fácil. Se surgirem dormência, fraqueza progressiva, febre ou perda de controle da bexiga ou do intestino, pare e procure avaliação médica. Emergência: 192.");
    expect(videoSearchNotice("pt")).toBe("Os links abrem uma busca no YouTube, não um vídeo revisado pela Aliv.iA. Se tiver dúvida na execução, confirme com um fisioterapeuta.");
    expect(selfReportNote("pt")).toBe("Relatório gerado por autoavaliação, sem exame presencial. Não há fisioterapeuta assistente vinculado a este caso.");
  });
});
