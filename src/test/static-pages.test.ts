import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { ORGANIZATION, blogSnapshots, buildSitemap, pagesWith, publicPaths, renderInclinometerHead, renderStaticPage, type BlogRow, type Snapshot } from "../../plugins/staticPagesPlugin";
import { INDEXABLE_PATHS, NOINDEX_FOLLOW_PATHS, canonicalFor, robotsFor } from "@/lib/publicRoutes";
import { PRO_PLAN_PRICE, PRO_PLAN_ANNUAL_TOTAL, PREMIUM_QUARTERLY_PRICE } from "@/constants/pricing";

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
  it("delivers the page text, heading and site links inside #root, not in noscript", () => {
    const html = renderStaticPage(base, snap);
    expect(html).not.toContain("<noscript>");
    expect(html).toContain('<div id="root"><div id="static-page">');
    expect(html).toContain("Teste &lt;b&gt;");
    for (const route of ["/", "/profissionais", "/clinica", "/para-pacientes", "/inclinometro", "/academico", "/blog", "/privacidade", "/termos"]) {
      expect(html).toContain(`<a href="${route}">`);
    }
  });
  it("prefers the captured body of the real page", () => {
    const html = renderStaticPage(base, { ...snap, body: '<main><h1>Título real</h1><h2>Seção</h2><a href="/blog">Blog</a></main>' });
    expect(html).toContain('<div id="static-page">\n<main><h1>Título real</h1><h2>Seção</h2>');
    expect(html).not.toContain("Linha 1");
  });
  it("keeps a single JSON-LD block per page, as one graph", () => {
    const withBase = base.replace("</head>", '<script type="application/ld+json">{"@type":"Organization"}</script></head>');
    const html = renderStaticPage(withBase, { ...snap, jsonLd: [{ "@type": "SoftwareApplication" }, { "@type": "BreadcrumbList" }] });
    expect(html.match(/application\/ld\+json/g)).toHaveLength(1);
    expect(html).toContain('{"@type":"SoftwareApplication"},{"@type":"BreadcrumbList"}]');
    expect(renderStaticPage(withBase, snap)).not.toContain("application/ld+json");
    expect(renderStaticPage(withBase, { ...snap, path: "/" }).match(/application\/ld\+json/g)).toHaveLength(1);
  });
  it("uses the page's own heading when it has one", () => {
    expect(renderStaticPage(base, { ...snap, h1: "Sistema para clínicas" })).toContain("<h1>Sistema para clínicas</h1>");
  });
  it("marks restricted pages noindex without a canonical", () => {
    const html = renderStaticPage(base, { path: "/studio", title: "Studio", description: "Restrita", text: "", noindex: true });
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain("og:url");
    expect(html).not.toContain("static-page");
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
  it("entrega título, descrição e imagem social antes de qualquer script", () => {
    const source = fs.readFileSync("index.html", "utf8").replace("<head>", '<head><script src="/assets/injected.js"></script>');
    const html = renderStaticPage(source, { path: "/", title: "Início | Aliv.iA", description: "Descrição", text: "" });
    const firstScript = html.indexOf("<script");
    for (const tag of ['property="og:title"', 'property="og:description"', 'property="og:image"', 'name="twitter:title"', 'name="twitter:description"']) {
      expect(html.indexOf(tag), tag).toBeGreaterThan(-1);
      expect(html.indexOf(tag), tag).toBeLessThan(firstScript);
    }
  });
});

describe("blog articles and sitemap", () => {
  const [article] = blogSnapshots([post]);
  const posts = JSON.parse(fs.readFileSync("seo/blog-posts.json", "utf8")) as BlogRow[];
  const pages = pagesWith(posts);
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
  it("keeps the three demos out of search and of the sitemap", () => {
    const xml = buildSitemap(pages);
    for (const route of ["/clinica/demo", "/profissionais/demo", "/para-pacientes/demo"]) {
      const demo = pages.find((p) => p.path === route)!;
      expect(demo.noindex).toBe(true);
      expect(renderStaticPage(base, demo)).toContain('<meta name="robots" content="noindex, follow" />');
      expect(xml).not.toContain(`<loc>https://aliviawebapp.com.br${route}</loc>`);
    }
  });
  it("dates every sitemap address from that page's own content", () => {
    const xml = buildSitemap(pages);
    const rows = xml.split("\n").filter((line) => line.includes("<loc>"));
    expect(rows.length).toBeGreaterThanOrEqual(12 + posts.length);
    for (const row of rows) expect(row).toMatch(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
    expect(xml).toContain("<loc>https://aliviawebapp.com.br/</loc>");
    expect(xml).toContain("https://aliviawebapp.com.br/profissionais</loc>");
  });
  it("lists indexable pages only, dating just the articles", () => {
    const xml = buildSitemap([snap, { ...snap, path: "/studio", noindex: true }, { ...snap, path: "/links", sitemap: false }, article]);
    expect(xml).toContain("<loc>https://aliviawebapp.com.br/clinica</loc></url>");
    expect(xml).toContain("<loc>https://aliviawebapp.com.br/blog/a</loc><lastmod>2026-03-06</lastmod>");
    expect(xml).not.toContain("/studio");
    expect(xml).not.toContain("/links");
  });
});

describe("noindex pages and publisher node", () => {
  const base = '<html><head><title>x</title><meta name="robots" content="index, follow" /></head><body><div id="root"></div></body></html>';
  it("keeps demos, Studio, professional signup and /links out of the public list and the sitemap", () => {
    const snapshots = JSON.parse(fs.readFileSync("seo/page-snapshots.json", "utf8")) as Snapshot[];
    const hidden = ["/profissionais/demo", "/clinica/demo", "/para-pacientes/demo", "/studio", "/studio-pro", "/professional/register", "/links"];
    const xml = buildSitemap(snapshots);
    for (const route of hidden) {
      const page = snapshots.find((s) => s.path === route)!;
      expect(publicPaths(snapshots)).not.toContain(route);
      expect(xml).not.toContain(`${route}</loc>`);
      expect(renderStaticPage(base, page)).toContain('<meta name="robots" content="noindex, follow" />');
      expect(robotsFor(route)).toBe("noindex, follow");
    }
  });
  it("adds the Organization node to every page graph exactly once", () => {
    const page = { path: "/clinica", title: "t", description: "d", text: "", jsonLd: [{ "@type": "WebPage", publisher: { "@id": ORGANIZATION["@id"] } }] };
    const graph = JSON.parse(renderStaticPage(base, page).match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)![1])["@graph"];
    expect(graph.filter((n: { "@id"?: string }) => n["@id"] === "https://aliviawebapp.com.br/#organization")).toHaveLength(1);
    expect(graph[0]).toMatchObject({ "@type": "Organization", name: "Aliv.iA", url: "https://aliviawebapp.com.br/", logo: "https://aliviawebapp.com.br/favicon.png" });
    const twice = JSON.parse(renderStaticPage(base, { ...page, jsonLd: [ORGANIZATION, ...page.jsonLd] }).match(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/)![1])["@graph"];
    expect(twice).toHaveLength(2);
  });
});

describe("indexing rules", () => {
  const snapshots = JSON.parse(fs.readFileSync("seo/page-snapshots.json", "utf8")) as Snapshot[];
  const bodies = JSON.parse(fs.readFileSync("seo/page-bodies.json", "utf8")) as Record<string, { html: string }>;
  it("indexes exactly the public pages and nothing from the app", () => {
    expect([...INDEXABLE_PATHS].sort()).toEqual(snapshots.filter((s) => !s.noindex).map((s) => s.path).sort());
    for (const demo of NOINDEX_FOLLOW_PATHS) expect(robotsFor(demo)).toBe("noindex, follow");
    for (const route of ["/auth", "/dashboard", "/hep/abc", "/assessment/professional/123", "/q/t", "/conta", "/payment-success", "/pagina-que-nao-existe"]) {
      expect(robotsFor(route)).toBe("noindex, nofollow");
    }
    expect(robotsFor("/blog/qualquer-artigo")).toBe("index, follow");
    expect(robotsFor("/profissionais/")).toBe("index, follow");
  });
  it("points each canonical at the page itself, with a slash only on the home", () => {
    expect(canonicalFor("/")).toBe("https://aliviawebapp.com.br/");
    expect(canonicalFor("/clinica/")).toBe("https://aliviawebapp.com.br/clinica");
    expect(renderStaticPage(base, { ...snapshots.find((s) => s.path === "/")! })).toContain('<link rel="canonical" href="https://aliviawebapp.com.br/" />');
  });
  it("delivers one H1 per captured page, equal to the page's declared heading and never the title", () => {
    for (const [route, body] of Object.entries(bodies)) {
      const snap = snapshots.find((s) => s.path === route)!;
      const h1 = body.html.match(/<h1>(.*?)<\/h1>/g) ?? [];
      expect(h1, route).toHaveLength(1);
      expect(h1[0], route).toBe(`<h1>${snap.h1}</h1>`);
      expect(snap.h1, route).not.toContain("| Aliv.iA");
      expect(snap.title.length, route).toBeLessThanOrEqual(60);
      expect(snap.description.length, route).toBeLessThanOrEqual(155);
    }
  });
  it("keeps structured prices equal to the app's prices, with no rating", () => {
    const text = (route: string) => JSON.stringify(snapshots.find((s) => s.path === route)!.jsonLd);
    expect(text("/profissionais")).toContain(`"price":"${PRO_PLAN_PRICE}.00"`);
    expect(text("/profissionais")).toContain(`"price":"${PRO_PLAN_ANNUAL_TOTAL}.00"`);
    expect(text("/para-pacientes")).toContain(`"price":"${PREMIUM_QUARTERLY_PRICE}.00"`);
    expect(JSON.stringify(snapshots)).not.toMatch(/aggregateRating|"review"/);
  });
});
