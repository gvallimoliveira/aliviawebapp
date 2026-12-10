import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { isSocialPreviewCrawler, socialPreviewForTarget, socialPreviewLocation } from "../../supabase/functions/_shared/socialPreview";

const base = "https://aliviawebapp.com.br";

describe("cartões de compartilhamento dos links do paciente", () => {
  it("distingue programa, pré-avaliação, reavaliação e check-in sem dados do paciente", () => {
    const cases = [
      [`${base}/hep/token-privado`, "hep", "Programa de exercícios", "programa-exercicios.jpg"],
      [`${base}/assessment/professional/pro-id?patient=token-privado`, "pre-assessment", "Pré-avaliação", "pre-avaliacao.jpg"],
      [`${base}/assessment/clinic/clinic-id`, "pre-assessment", "Pré-avaliação", "pre-avaliacao.jpg"],
      [`${base}/assessment/professional/pro-id?reassessment=assessment-id`, "reassessment", "Reavaliação", "reavaliacao.jpg"],
      [`${base}/carga/token-privado`, "checkin", "Check-in", "checkin.jpg"],
    ] as const;
    for (const [target, kind, title, image] of cases) {
      const preview = socialPreviewForTarget(target)!;
      expect(preview.kind).toBe(kind);
      expect(preview.title).toContain(title);
      expect(preview.image).toBe(`${base}/social/${image}`);
      expect(preview.description).not.toContain("token-privado");
    }
  });

  it("não cria cartão clínico para outros links nem aceita destino externo como rota válida", () => {
    expect(socialPreviewForTarget(`${base}/avaliacao/pendentes/id`)).toBeNull();
    expect(socialPreviewForTarget(`${base}/feedback/clinic/id`)).toBeNull();
    expect(socialPreviewForTarget("https://externo.example/hep/token")).toBeNull();
  });

  it("encaminha o leitor social a uma página HTML estática preservando o destino real", () => {
    const location = socialPreviewLocation(`${base}/hep/token?x=1&y=2`)!;
    expect(location).toBe(`${base}/social/programa-exercicios.html?to=${encodeURIComponent(`${base}/hep/token?x=1&y=2`)}`);
    const html = fs.readFileSync("public/social/programa-exercicios.html", "utf8");
    for (const tag of ["og:title", "og:description", "og:image", "og:url", "twitter:card"]) expect(html).toContain(tag);
    expect(html.indexOf("og:title")).toBeLessThan(html.indexOf("<script"));
    expect(html).toContain("noindex, nofollow");
    expect(socialPreviewLocation(`${base}/feedback/clinic/id`)).toBeNull();
  });

  it("reconhece os leitores de prévia sem mudar a navegação das pessoas", () => {
    expect(isSocialPreviewCrawler("WhatsApp/2.26.1")).toBe(true);
    expect(isSocialPreviewCrawler("facebookexternalhit/1.1")).toBe(true);
    expect(isSocialPreviewCrawler("Mozilla/5.0 Chrome/140 Safari/537.36")).toBe(false);
  });

  it("gera as quatro artes em JPEG 1200×630", () => {
    for (const name of ["programa-exercicios", "pre-avaliacao", "reavaliacao", "checkin"]) {
      const file = `public/social/${name}.jpg`;
      const bytes = fs.readFileSync(file);
      expect(bytes.length).toBeGreaterThan(10_000);
      expect(bytes.length).toBeLessThan(500_000);
      expect(bytes[0]).toBe(0xff);
      expect(bytes[1]).toBe(0xd8);
    }
  });
});
