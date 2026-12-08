import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { blogSnapshots, buildSitemap, renderInclinometerHead, renderStaticPage } from "../../plugins/staticPagesPlugin";

const base = `<html><head><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, viewport-fit=cover" /><title>Home</title><meta name="description" content="x"><link rel="canonical" href="https://aliviawebapp.com.br" /><meta property="og:url" content="https://aliviawebapp.com.br" /><meta name="robots" content="index, follow" />
<script id="fallback-robots">var pub = [];</script></head><body><div id="root"></div></body></html>`;
const snap = { path: "/clinica", title: "Clínica | Aliv.iA", description: "Agenda e prontuário", text: "Linha 1\n\nTeste <b>" };
const post = { slug: "a", title_pt: "Artigo", excerpt_pt: "Resumo", content_pt: "<h2>Parte</h2><p>Texto &amp; <strong>mais</strong></p>", author_name: "Aliv.iA", cover_image_url: null, published_at: "2026-03-05T04:41:38Z", updated_at: "2026-03-06T00:00:00Z", tags: ["dor"] };

describe("static public pages", () => {
  it("points title, canonical and og:url at the page itself", () => {
    const html = renderStaticPage(base, snap);
    expect(html).toContain("<title>Clínica | Aliv.iA</title>");
    expect(html).toContain('<link rel="canonical" href="https://aliviawebapp.com.br/clinica" />');
    expect(html).toContain('<meta property="og:url" content="https://aliviawebapp.com.br/clinica" />');
    expect(html).not.toContain('href="https://aliviawebapp.com.br" />');
  });
  it("exposes the page text escaped inside noscript", () => {
    const html = renderStaticPage(base, snap);
    expect(html).toContain("<noscript><main>");
    expect(html).toContain("Teste &lt;b&gt;");
    expect(html).toContain('<div id="root"></div>');
  });
  it("uses the page's own heading when it has one", () => {
    expect(renderStaticPage(base, { ...snap, h1: "Sistema para clínicas" })).toContain("<h1>Sistema para clínicas</h1>");
  });
  it("marks restricted pages noindex without a canonical", () => {
    const html = renderStaticPage(base, { path: "/studio", title: "Studio", description: "Restrita", text: "", noindex: true });
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain("og:url");
    expect(html).not.toContain("<noscript>");
  });
  it("keeps the unknown-route guard only in the home file", () => {
    expect(renderStaticPage(base, snap)).not.toContain("fallback-robots");
    expect(renderStaticPage(base, { ...snap, path: "/" })).toContain("fallback-robots");
  });
  it("lets all public content zoom and keeps only the measuring tool lock", () => {
    expect(renderStaticPage(base, snap)).not.toContain("maximum-scale");
    expect(renderStaticPage(base, { ...snap, path: "/" })).not.toContain("maximum-scale");
    expect(renderInclinometerHead(base.replace(", maximum-scale=1.0", ""))).toContain("maximum-scale=1.0");
    expect(renderInclinometerHead(base)).toContain("maximum-scale=1.0");
  });
  it("gives the inclinometer its usage text and its own shortcut identity", () => {
    const html = renderInclinometerHead(base, { path: "/inclinometro", title: "Inclinômetro Digital", description: "Meça ADM", text: "Comparar lados" });
    expect(html).toContain("<title>Inclinômetro Digital</title>");
    expect(html).toContain("<p>Comparar lados</p>");
    expect(html).toContain('href="/inclinometer-manifest.webmanifest"');
  });
});

describe("blog articles and sitemap", () => {
  const [article] = blogSnapshots([post]);
  it("builds one page per article with its text and the stored author", () => {
    expect(article.path).toBe("/blog/a");
    expect(article.h1).toBe("Artigo");
    expect(article.text).toBe("Parte\n\nTexto & mais");
    const data = article.jsonLd?.[0] as { "@type": string; author: Record<string, string> };
    expect(data["@type"]).toBe("BlogPosting");
    expect(data.author["@id"]).toBe("https://aliviawebapp.com.br/#organization");
    const named = blogSnapshots([{ ...post, author_name: "Guilherme Vallim" }])[0].jsonLd?.[0] as { author: Record<string, string> };
    expect(named.author).toEqual({ "@type": "Person", name: "Guilherme Vallim" });
  });
  it("embeds the article data in the page head without breaking out of the script", () => {
    const html = renderStaticPage(base, { ...article, title: "</script><b>" });
    expect(html).toContain('<script type="application/ld+json" data-seo="jsonld">');
    expect(html).not.toContain("</script><b>");
  });
  it("excludes the three demo routes without inventing dates for landings", () => {
    const pages = JSON.parse(fs.readFileSync("seo/page-snapshots.json", "utf8"));
    const xml = buildSitemap(pages);
    for (const route of ["/clinica/demo", "/profissionais/demo", "/para-pacientes/demo"]) {
      expect(pages.find((p: { path: string }) => p.path === route).sitemap).toBe(false);
      expect(xml).not.toContain(`<loc>https://aliviawebapp.com.br${route}</loc>`);
    }
    expect(xml).toContain("https://aliviawebapp.com.br/profissionais</loc>");
    expect(xml).not.toContain("<lastmod>");
  });
  it("lists indexable pages only, dating just the articles", () => {
    const xml = buildSitemap([snap, { ...snap, path: "/studio", noindex: true }, { ...snap, path: "/links", sitemap: false }, article]);
    expect(xml).toContain("<loc>https://aliviawebapp.com.br/clinica</loc></url>");
    expect(xml).toContain("<loc>https://aliviawebapp.com.br/blog/a</loc><lastmod>2026-03-06</lastmod>");
    expect(xml).not.toContain("/studio");
    expect(xml).not.toContain("/links");
  });
});
