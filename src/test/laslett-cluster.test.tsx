import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import LaslettClusterBlock from "@/components/dashboard/LaslettClusterBlock";
import {
  laslettPromptBlock, laslettReading, laslettReference, laslettReportText, withLaslettText, type LaslettCluster,
} from "@/lib/laslettCluster";
import { mergeSacroiliacCluster } from "@/lib/sacroiliacCluster";

const NEG4 = { distraction: "negative", thighThrust: "negative", compression: "negative", sacralThrust: "negative" } as const;

describe("cluster de Laslett: regra de 2 de 4", () => {
  it("2 positivos entre os 4 testes já dão cluster positivo, mesmo parando ali", () => {
    const r = laslettReading({ distraction: "positive", thighThrust: "positive" });
    expect(r).toMatchObject({ done4: 2, positive4: 2, status: "positive", six: null });
  });

  it("1 positivo com os 4 testes feitos é negativo", () => {
    expect(laslettReading({ ...NEG4, thighThrust: "positive" })).toMatchObject({ positive4: 1, status: "negative" });
    expect(laslettReading(NEG4)).toMatchObject({ positive4: 0, status: "negative" });
  });

  it("teste não feito não conta como negativo", () => {
    // 1 positivo e 2 por fazer: ainda dá para chegar a 2.
    expect(laslettReading({ distraction: "positive", compression: "negative" })).toMatchObject({ done4: 2, status: "incomplete" });
    expect(laslettReading({ distraction: "negative" })).toMatchObject({ done4: 1, status: "incomplete" });
    // 3 negativos: o quarto teste não muda mais o resultado.
    expect(laslettReading({ distraction: "negative", thighThrust: "negative", compression: "negative" })?.status).toBe("negative");
    expect(laslettReading({})).toBeNull();
    expect(laslettReading({ distraction: "talvez" })).toBeNull();
  });

  it("Gaenslen não entra na regra de 2 de 4", () => {
    const r = laslettReading({ ...NEG4, gaenslenRight: "positive", gaenslenLeft: "positive" });
    expect(r).toMatchObject({ positive4: 0, status: "negative" });
    expect(r?.six).toMatchObject({ positive: 2, rule: false, allNegative: false });
  });
});

describe("cluster de Laslett: regra de 3 de 6", () => {
  it("só é calculada com Gaenslen direito e esquerdo registrados", () => {
    expect(laslettReading({ distraction: "positive", thighThrust: "positive", gaenslenRight: "positive" })?.six).toBeNull();
    const r = laslettReading({ distraction: "positive", thighThrust: "positive", compression: "negative", sacralThrust: "negative", gaenslenRight: "positive", gaenslenLeft: "negative" });
    expect(r?.six).toMatchObject({ done: 6, positive: 3, rule: true });
  });

  it("os 6 negativos tornam a sacroilíaca improvável como fonte da dor", () => {
    const all = { ...NEG4, gaenslenRight: "negative", gaenslenLeft: "negative" } as const;
    expect(laslettReading(all)?.six).toMatchObject({ rule: false, allNegative: true });
    expect(laslettReportText(all, "pt")).toContain("Nenhum dos 6 testes reproduziu a dor conhecida");
    // Com um dos quatro por fazer, a frase não aparece.
    const partial: LaslettCluster = { ...all }; delete partial.sacralThrust;
    expect(laslettReading(partial)?.six?.allNegative).toBe(false);
  });
});

describe("cluster de Laslett: textos", () => {
  it("a referência traz as duas regras com os números do artigo e nunca a mistura antiga", () => {
    for (const lang of ["pt", "en", "es"] as const) {
      const ref = laslettReference(lang);
      expect(ref).toContain("88%");
      expect(ref).toContain("94%");
      expect(ref).toContain("78%");
      expect(ref).not.toContain("91%");
    }
    const text = laslettReportText({ distraction: "positive", thighThrust: "positive" }, "pt");
    expect(text).toContain("Distração: positivo · Thigh thrust: positivo");
    expect(text).toContain("Cluster de Laslett positivo (2 de 4; regra de 2 ou mais de 4)");
    expect(text).not.toMatch(/de 5|decisão clínica é sua/);
  });

  it("entra depois do texto livre do exame e some sem registro", () => {
    expect(withLaslettText("SLR negativo.", {}, "pt")).toBe("SLR negativo.");
    expect(withLaslettText("", undefined, "pt")).toBe("");
    expect(withLaslettText("SLR negativo.", { distraction: "positive" }, "pt").startsWith("SLR negativo.\n\nCluster de Laslett")).toBe(true);
    expect(laslettPromptBlock({})).toBe("");
    expect(laslettPromptBlock({ ...NEG4 })).toContain("Laslett cluster negative (0 of 4 positive; 4 of 4 tests done).");
  });

  it("as sugestões da IA não repetem os testes do bloco, mas mantêm a distração cervical", () => {
    const ai = [
      { name: "Thigh Thrust Test", category: "orthopedic", rationale: "" },
      { name: "Teste de Gaenslen", category: "orthopedic", rationale: "" },
      { name: "Teste de distração cervical", category: "orthopedic", rationale: "" },
      { name: "FABER", category: "orthopedic", rationale: "" },
    ];
    expect(mergeSacroiliacCluster(ai, true, "pt").map((s) => s.name)).toEqual(["Teste de distração cervical", "FABER"]);
    expect(mergeSacroiliacCluster(ai, false, "pt")).toHaveLength(4);
  });
});

function Harness() {
  const [value, setValue] = useState<LaslettCluster>({});
  return <LaslettClusterBlock value={value} onChange={setValue} lang="pt" detected />;
}
const tap = (test: string, result: "Positivo" | "Negativo") =>
  fireEvent.click(screen.getByRole("group", { name: test }).querySelector(`button:nth-child(${result === "Positivo" ? 1 : 2})`)!);

describe("bloco do cluster de Laslett na avaliação manual", () => {
  it("abre sem nada marcado e sem leitura", () => {
    render(<Harness />);
    expect(screen.queryByTestId("laslett-reading")).toBeNull();
    expect(screen.queryAllByRole("button", { pressed: true })).toHaveLength(0);
    expect(screen.queryByRole("group", { name: "Gaenslen direito" })).toBeNull();
    expect(screen.getByText(/Pode parar quando 2 testes forem positivos/)).toBeTruthy();
  });

  it("marca, lê o resultado e desmarca com um segundo toque", () => {
    render(<Harness />);
    tap("Distração", "Positivo");
    expect(screen.getByTestId("laslett-reading").textContent).toContain("1 de 4 testes realizados");
    expect(screen.getByTestId("laslett-reading").textContent).toContain("Ainda sem leitura do cluster");
    tap("Thigh thrust", "Positivo");
    expect(screen.getByTestId("laslett-reading").textContent).toContain("Cluster de Laslett positivo (2 de 4");
    expect(screen.getByTestId("laslett-reading").textContent).toContain("a decisão clínica é sua");
    tap("Thigh thrust", "Positivo");
    expect(screen.getByTestId("laslett-reading").textContent).toContain("1 de 4 testes realizados");
  });

  it("Gaenslen entra por escolha e, ao remover, apaga só os dois lados", () => {
    render(<Harness />);
    tap("Distração", "Negativo"); tap("Thigh thrust", "Negativo"); tap("Compressão", "Negativo"); tap("Sacral thrust", "Negativo");
    fireEvent.click(screen.getByRole("button", { name: "Adicionar Gaenslen (D e E)" }));
    tap("Gaenslen direito", "Negativo"); tap("Gaenslen esquerdo", "Negativo");
    expect(screen.getByTestId("laslett-reading").textContent).toContain("Nenhum dos 6 testes reproduziu a dor conhecida");
    fireEvent.click(screen.getByRole("button", { name: "Remover Gaenslen" }));
    expect(screen.queryByRole("group", { name: "Gaenslen direito" })).toBeNull();
    expect(screen.getByTestId("laslett-reading").textContent).toContain("Cluster de Laslett negativo (0 de 4 positivos; 4 de 4 testes realizados)");
  });
});
