import { describe, expect, it } from "vitest";
import {
  detectShoulderClusters,
  getShoulderClusterSuggestions,
  mergeShoulderClusters,
} from "@/lib/shoulderClusters";

describe("conjuntos de testes de ombro", () => {
  it("queixa de ombro sugere o conjunto de dor subacromial e deixa o labral a um toque", () => {
    expect(detectShoulderClusters({ painRegionIds: ["right_shoulder"] })).toEqual({
      impingement: true,
      labral: false,
      labralAvailable: true,
    });
    expect(detectShoulderClusters({ texts: ["Dor no ombro ao elevar o braço"] }).impingement).toBe(true);
  });

  it("sem queixa de ombro nada é sugerido, mesmo com estalido ou pedido manual", () => {
    expect(
      detectShoulderClusters({ painRegionIds: ["right_knee"], texts: ["estalido ao agachar"], labralRequested: true }),
    ).toEqual({ impingement: false, labral: false, labralAvailable: false });
  });

  it("sinal labral na história de ombro inclui os testes de SLAP", () => {
    const d = detectShoulderClusters({
      painRegionIds: ["left_shoulder"],
      texts: ["Estalido doloroso profundo após queda com o braço estendido"],
    });
    expect(d.labral).toBe(true);
    expect(d.labralAvailable).toBe(false);
  });

  it("palavras parecidas não levantam suspeita labral", () => {
    const d = detectShoulderClusters({
      painRegionIds: ["left_shoulder"],
      texts: ["Dor na contração ao atravessar a rua"],
    });
    expect(d.labral).toBe(false);
  });

  it("pedido do profissional inclui os testes de SLAP sem sinal no texto", () => {
    const d = detectShoulderClusters({ painRegionIds: ["shoulder_right"], labralRequested: true });
    expect(d).toEqual({ impingement: true, labral: true, labralAvailable: true });
  });

  it("o cluster de Michener tem os cinco testes do artigo, mais o SSMP", () => {
    const names = getShoulderClusterSuggestions("impingement", "pt").map((s) => s.name);
    expect(names).toEqual([
      "Hawkins-Kennedy",
      "Neer",
      "Arco doloroso",
      "Jobe (lata vazia)",
      "Rotação lateral resistida",
      "SSMP — modificação de sintomas do ombro",
    ]);
  });

  it("os testes labrais são compressão passiva, distração passiva, uppercut e Yergason", () => {
    expect(getShoulderClusterSuggestions("labral", "pt").map((s) => s.name)).toEqual([
      "Compressão passiva",
      "Distração passiva",
      "Uppercut",
      "Yergason",
    ]);
  });

  it("não repete um teste do conjunto sugerido pela IA com outro nome", () => {
    const ai = [
      { name: "Teste de Neer", category: "orthopedic", rationale: "x" },
      { name: "Empty can test", category: "orthopedic", rationale: "x" },
      { name: "Teste de Yergason", category: "orthopedic", rationale: "x" },
      { name: "Discinesia escapular", category: "motor_control", rationale: "x" },
    ];
    const onlyImpingement = mergeShoulderClusters(ai, { impingement: true, labral: false }, "pt").map((s) => s.name);
    expect(onlyImpingement).toHaveLength(8);
    expect(onlyImpingement.slice(6)).toEqual(["Teste de Yergason", "Discinesia escapular"]);

    const both = mergeShoulderClusters(ai, { impingement: true, labral: true }, "pt").map((s) => s.name);
    expect(both).toHaveLength(11);
    expect(both[both.length - 1]).toBe("Discinesia escapular");
  });

  it("sem conjunto detectado, as sugestões ficam intactas", () => {
    const ai = [{ name: "Teste de Neer", category: "orthopedic", rationale: "x" }];
    expect(mergeShoulderClusters(ai, { impingement: false, labral: false })).toBe(ai);
  });
});
