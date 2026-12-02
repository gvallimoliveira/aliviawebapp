import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { canGeneratePendingPremiumPlan, findPendingPremiumPlan, splitSavedResults } from "@/lib/pendingPremiumPlan";
import { exerciseVideoLinks, primaryExerciseVideoLink } from "@/lib/exerciseVideoLinks";

const base = { id: "a1", type: "premium", user_id: "u1", payment_status: "paid", diagnosis: { primary: "x" }, treatment_plan: null };

describe("plano Premium pendente no painel", () => {
  it("libera a geração para a autoavaliação Premium paga, do próprio paciente, sem plano", () => {
    expect(canGeneratePendingPremiumPlan(base, "u1")).toBe(true);
    expect(canGeneratePendingPremiumPlan({ ...base, payment_status: "covered" }, "u1")).toBe(true);
  });

  it("não libera sem pagamento, sem hipótese, com plano pronto ou para outra conta", () => {
    expect(canGeneratePendingPremiumPlan({ ...base, payment_status: "pending" }, "u1")).toBe(false);
    expect(canGeneratePendingPremiumPlan({ ...base, diagnosis: null }, "u1")).toBe(false);
    expect(canGeneratePendingPremiumPlan({ ...base, treatment_plan: { phases: [] } }, "u1")).toBe(false);
    expect(canGeneratePendingPremiumPlan(base, "u2")).toBe(false);
    expect(canGeneratePendingPremiumPlan(base, null)).toBe(false);
    expect(canGeneratePendingPremiumPlan({ ...base, type: "basic" }, "u1")).toBe(false);
  });

  it("não se aplica a avaliações de profissional ou clínica nem a sinal de alerta positivo", () => {
    expect(canGeneratePendingPremiumPlan({ ...base, professional_id: "p1" }, "u1")).toBe(false);
    expect(canGeneratePendingPremiumPlan({ ...base, clinic_id: "c1" }, "u1")).toBe(false);
    expect(canGeneratePendingPremiumPlan({ ...base, red_flags: { any_positive: true } }, "u1")).toBe(false);
    expect(canGeneratePendingPremiumPlan({ ...base, red_flags: { any_positive: false } }, "u1")).toBe(true);
  });

  it("aponta a pendência mais recente da lista", () => {
    const list = [{ ...base, id: "novo", treatment_plan: { phases: [] } }, { ...base, id: "pendente" }, { ...base, id: "antigo" }];
    expect(findPendingPremiumPlan(list, "u1")?.id).toBe("pendente");
    expect(findPendingPremiumPlan([], "u1")).toBeNull();
  });

  it("separa questionários e testes salvos juntos", () => {
    const r = splitSavedResults([{ questionnaireId: "koos", score: 60 }, { testId: "squat", result: "pain" }, { other: 1 }]);
    expect(r.questionnaireResults).toHaveLength(1);
    expect(r.testResults).toHaveLength(1);
    expect(splitSavedResults(null)).toEqual({ questionnaireResults: [], testResults: [] });
  });
});

describe("links de vídeo dos exercícios", () => {
  it("usa os termos de busca do plano", () => {
    const links = exerciseVideoLinks({ name: "Ponte", searchQueryPro: "glute bridge physiotutors", searchQueryShorts: "glute bridge shorts" });
    expect(links.map((l) => l.kind)).toEqual(["pro", "shorts"]);
    expect(links[0].url).toBe("https://www.youtube.com/results?search_query=glute%20bridge%20physiotutors");
  });

  it("aceita endereço direto apenas quando é https", () => {
    expect(exerciseVideoLinks({ name: "x", videoUrl: "https://youtu.be/abc" })).toEqual([{ kind: "direct", url: "https://youtu.be/abc" }]);
    expect(exerciseVideoLinks({ name: "Ponte", videoUrl: "javascript:alert(1)" })[0].kind).toBe("search");
  });

  it("todo exercício com nome tem ao menos um link, e sem nome não inventa", () => {
    expect(primaryExerciseVideoLink({ name: "Ponte de glúteo" })).toBe("https://www.youtube.com/results?search_query=Ponte%20de%20gl%C3%BAteo");
    expect(primaryExerciseVideoLink({ name: "  " })).toBeNull();
    expect(primaryExerciseVideoLink(null)).toBeNull();
  });
});
