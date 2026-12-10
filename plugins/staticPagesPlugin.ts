import fs from "fs";
import path from "path";
import type { Plugin } from "vite";

/**
 * Writes dist/<route>/index.html for public pages with their own head tags,
 * one JSON-LD @graph and the page's real headings, text and links inside
 * #root, so crawlers that skip JavaScript read the page. React replaces that
 * static block when it mounts; the app still boots from the same bundle.
 */
export interface Snapshot {
  path: string;
  title: string;
  description: string;
  /** Plain-text copy, used only when the page has no captured body. */
  text: string;
  /** Visible heading of the page; defaults to the title. */
  h1?: string;
  /** Demonstration or duplicate page: robots noindex, no canonical. */
  noindex?: boolean;
  /** Keep the pinch-zoom lock (measurement tools, app shell). */
  keepZoomLock?: boolean;
  /** Listed in sitemap.xml unless false or noindex. */
  sitemap?: boolean;
  /** Page-specific date of the last content change. */
  lastmod?: string;
  /** Nodes of the page's single JSON-LD @graph. */
  jsonLd?: unknown[];
  /** Semantic HTML of the page (headings, paragraphs, links), placed inside #root. */
  body?: string;
}
export interface BlogRow {
  slug: string; title_pt: string; excerpt_pt: string | null; content_pt: string; author_name: string;
  cover_image_url: string | null; published_at: string | null; updated_at: string | null; tags: string[] | null;
}
/** Captured by scripts/capture-seo-bodies.py from the rendered page. */
export interface CapturedBody { html: string; hash: string; lastmod: string }

const SITE = "https://aliviawebapp.com.br";
const SITE_NAME = "Aliv.iA";
const BLOG_API = "https://vjrtsqgnoeehviypkqrf.supabase.co/rest/v1/blog_posts?select=slug,title_pt,excerpt_pt,content_pt,author_name,cover_image_url,published_at,updated_at,tags&published=eq.true&order=published_at.desc";
const BLOG_KEY = "sb_publishable_DdacR4BQerr_RCZsaeIY5Q_WUUZr5tZ";
const SNAPSHOTS = path.resolve(__dirname, "../seo/page-snapshots.json");
const BODIES = path.resolve(__dirname, "../seo/page-bodies.json");
const BLOG_FALLBACK = path.resolve(__dirname, "../seo/blog-posts.json");

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const FALLBACK_SCRIPT = /\s*<script\b[^>]*id="fallback-robots"[^>]*>[\s\S]*?<\/script>/;
const JSON_LD_SCRIPT = /\s*<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/g;
/** Publisher node every page graph carries, so `publisher`/`author` references resolve on the page itself. */
export const ORGANIZATION = { "@type": "Organization", "@id": `${SITE}/#organization`, name: SITE_NAME, url: `${SITE}/`, logo: `${SITE}/favicon.png` };
const canonical = (p: string) => (p === "/" ? `${SITE}/` : `${SITE}${p}`);
const breadcrumb = (items: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, p], i) => ({ "@type": "ListItem", position: i + 1, name, item: canonical(p) })),
});

/** Same links as the visible header and footer (src/components/Footer.tsx). */
const SITE_LINKS: [string, string][] = [
  ["/", "Início"], ["/profissionais", "Para fisioterapeutas"], ["/clinica", "Para clínicas"], ["/para-pacientes", "Para pacientes"],
  ["/inclinometro", "Inclinômetro"], ["/academico", "Para estudantes"], ["/blog", "Blog"], ["/privacidade", "Privacidade"], ["/termos", "Termos de Uso"],
];
const linkList = (links: [string, string][]) => links.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join(" · ");
export const staticHeader = () => `<header><nav>${linkList(SITE_LINKS.slice(0, 7))} · <a href="/auth">Entrar</a></nav></header>`;
export const staticFooter = () => `<footer><nav>${linkList(SITE_LINKS)}</nav></footer>`;

/** Stored article markup without scripts, styles or inline handlers. */
export function safeHtml(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|embed)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|style|iframe|object|embed)\b[^>]*>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1="#"');
}

/** Vite may inject its bundle before the original head tags. Social crawlers
 * need the complete card before any script, so hoist all OG/Twitter tags last. */
export function hoistSocialMetadata(html: string): string {
  const tags: string[] = [];
  const without = html.replace(/\s*<meta\s+(?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g, (tag) => { tags.push(tag.trim()); return ""; });
  if (!tags.length) return html;
  const firstScript = without.search(/<script\b/i);
  const block = `    ${tags.join("\n    ")}\n`;
  return firstScript >= 0 ? `${without.slice(0, firstScript)}${block}${without.slice(firstScript)}` : without.replace("</head>", `${block}</head>`);
}

export function renderStaticPage(html: string, s: Snapshot): string {
  const url = canonical(s.path);
  const set = (re: RegExp, tag: string) => (re.test(html) ? (html = html.replace(re, tag)) : (html = html.replace("</head>", `    ${tag}\n  </head>`)));
  set(/<title>[\s\S]*?<\/title>/, `<title>${esc(s.title)}</title>`);
  set(/<meta name="description"[^>]*>/, `<meta name="description" content="${esc(s.description)}">`);
  set(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${esc(s.title)}" />`);
  set(/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${esc(s.description)}" />`);
  set(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${esc(s.title)}" />`);
  set(/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${esc(s.description)}" />`);
  if (s.noindex) {
    html = html.replace(/\s*<link rel="canonical"[^>]*>/, "").replace(/\s*<meta property="og:url"[^>]*>/, "");
    set(/<meta name="robots"[^>]*>/, `<meta name="robots" content="noindex, follow" />`);
  } else {
    set(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${url}" />`);
    set(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${url}" />`);
    // Public content, including the home page, must allow browser zoom.
    if (!s.keepZoomLock) html = html.replace(/(<meta name="viewport" content="[^"]*?),\s*maximum-scale=[\d.]+/, "$1");
  }
  // The fallback guard only belongs to the file served for unknown and private routes.
  if (s.path !== "/") html = html.replace(FALLBACK_SCRIPT, "");
  // One JSON-LD block per page: the home keeps the one written in index.html.
  if (s.path !== "/" || s.jsonLd?.length) html = html.replace(JSON_LD_SCRIPT, "");
  if (s.jsonLd?.length) {
    const hasOrg = s.jsonLd.some((n) => (n as { "@id"?: string })?.["@id"] === ORGANIZATION["@id"]);
    const graph = { "@context": "https://schema.org", "@graph": hasOrg ? s.jsonLd : [ORGANIZATION, ...s.jsonLd] };
    html = html.replace("</head>", `    <script type="application/ld+json" data-seo="jsonld">${JSON.stringify(graph).replace(/</g, "\\u003c")}</script>\n  </head>`);
  }
  const body = s.body ?? textBody(s);
  if (!body) return hoistSocialMetadata(html);
  // On the home file (also served for private routes) the block leaves before the app mounts.
  const cleanup = s.path === "/" ? `<script>if(window.__aliviaPrivateRoute){var e=document.getElementById("static-page");if(e)e.parentNode.removeChild(e);}</script>` : "";
  return hoistSocialMetadata(html.replace(/<div id="root">\s*<\/div>/, `<div id="root"><div id="static-page">\n${body}\n</div></div>${cleanup}`));
}

/** Pages without a captured body still get a heading, their text and the site links. */
function textBody(s: Snapshot): string {
  if (!s.text.trim()) return "";
  const paragraphs = s.text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("\n");
  return `${staticHeader()}\n<main><h1>${esc(s.h1 ?? s.title)}</h1>\n${paragraphs}</main>\n${staticFooter()}`;
}

const INCLINOMETER: Snapshot = { path: "/inclinometro", title: "Inclinômetro | Aliv.iA", description: "Medição angular com os sensores do celular.", text: "", keepZoomLock: true };

/** iOS shortcut discovery must not depend on executing the application. */
export function renderInclinometerHead(html: string, snapshot: Snapshot = INCLINOMETER): string {
  // Preserve the measurement surface's existing gesture behaviour only here.
  const toolHtml = html.replace(/<meta name="viewport" content="[^"]*"[^>]*>/, (tag) =>
    tag.includes("maximum-scale") ? tag : tag.replace('content="', 'content="maximum-scale=1.0, '));
  return renderStaticPage(toolHtml, { ...snapshot, path: "/inclinometro", keepZoomLock: true })
    .replace(/<script\b[^>]*id="app-shortcut-head"[^>]*>[\s\S]*?<\/script>/, "")
    .replace("</head>", `    <link rel="manifest" href="/inclinometer-manifest.webmanifest" />
    <link rel="apple-touch-icon" sizes="180x180" href="/icons/inclinometer-icon-v2-180.png" />
    <link rel="apple-touch-icon-precomposed" sizes="180x180" href="/icons/inclinometer-icon-v2-180.png" />
    <meta name="apple-mobile-web-app-title" content="Inclinômetro" />
    <meta name="theme-color" content="#3a9e8e" />
  </head>`);
}

/** Article text without markup, keeping paragraph breaks. */
export function plainText(htmlOrMarkdown: string): string {
  return htmlOrMarkdown
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/(p|h[1-6]|li|ul|ol|blockquote|tr|table|div)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const brDate = (iso?: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "");

/** One static page per published article; the stored author is kept as is. */
export function blogSnapshots(posts: BlogRow[]): Snapshot[] {
  return posts.map((p) => {
    const url = `${SITE}/blog/${p.slug}`;
    const description = p.excerpt_pt || p.title_pt;
    const institutional = !p.author_name || p.author_name === SITE_NAME;
    const dates = [p.published_at && `Publicado em ${brDate(p.published_at)}`, p.updated_at && `Atualizado em ${brDate(p.updated_at)}`].filter(Boolean).join(" · ");
    return {
      path: `/blog/${p.slug}`,
      title: `${p.title_pt} | Aliv.iA Blog`,
      h1: p.title_pt,
      description,
      text: plainText(p.content_pt),
      body: `${staticHeader()}\n<main><article><h1>${esc(p.title_pt)}</h1>\n<p>${esc(p.author_name || SITE_NAME)}${dates ? ` · ${dates}` : ""}</p>\n${safeHtml(p.content_pt)}</article>\n<p><a href="/blog">Voltar ao blog</a></p></main>\n${staticFooter()}`,
      lastmod: (p.updated_at || p.published_at || "").slice(0, 10) || undefined,
      jsonLd: [{
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: p.title_pt,
        description,
        url,
        image: p.cover_image_url || undefined,
        datePublished: p.published_at || undefined,
        dateModified: p.updated_at || p.published_at || undefined,
        inLanguage: "pt-BR",
        keywords: p.tags?.join(", ") || undefined,
        author: institutional ? { "@type": "Organization", "@id": `${SITE}/#organization`, name: SITE_NAME, url: `${SITE}/` } : { "@type": "Person", name: p.author_name },
        publisher: { "@type": "Organization", "@id": `${SITE}/#organization`, name: SITE_NAME, url: `${SITE}/` },
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
      }, breadcrumb([[SITE_NAME, "/"], ["Blog", "/blog"], [p.title_pt, `/blog/${p.slug}`]])],
    };
  });
}

/** The blog index lists every published article, so it is rebuilt from the posts on each build. */
export function blogIndexPage(index: Snapshot, posts: BlogRow[]): Snapshot {
  const items = posts.map((p) => `<h2><a href="/blog/${p.slug}">${esc(p.title_pt)}</a></h2>\n<p>${esc(p.excerpt_pt || "")}</p>`).join("\n");
  const latest = posts.map((p) => (p.updated_at || p.published_at || "").slice(0, 10)).filter(Boolean).sort().pop();
  return {
    ...index,
    body: `${staticHeader()}\n<main><h1>${esc(index.h1 ?? index.title)}</h1>\n<p>${esc(index.description)}</p>\n${items}</main>\n${staticFooter()}`,
    lastmod: latest ?? index.lastmod,
  };
}

/** Paths the fallback guard leaves indexable. */
export const publicPaths = (pages: Snapshot[]) => pages.filter((s) => !s.noindex).map((s) => s.path);

export function buildSitemap(pages: Snapshot[]): string {
  const rows = pages.filter((s) => !s.noindex && s.sitemap !== false).map((s) =>
    `  <url><loc>${canonical(s.path)}</loc>${s.lastmod ? `<lastmod>${s.lastmod}</lastmod>` : ""}</url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`;
}

const readJson = <T,>(file: string, fallback: T): T => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) as T : fallback);

/** Published articles from the live blog; the committed copy covers an offline build. */
export async function loadBlogPosts(): Promise<BlogRow[]> {
  try {
    const res = await fetch(BLOG_API, { headers: { apikey: BLOG_KEY }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`blog ${res.status}`);
    const rows = (await res.json()) as BlogRow[];
    if (Array.isArray(rows) && rows.length > 0) return rows;
  } catch { /* offline build: use the committed copy */ }
  return readJson<BlogRow[]>(BLOG_FALLBACK, []);
}

/** Landing snapshots joined with their captured body and its content date. */
export function pagesWith(posts: BlogRow[]): Snapshot[] {
  const bodies = readJson<Record<string, CapturedBody>>(BODIES, {});
  const pages = readJson<Snapshot[]>(SNAPSHOTS, []).map((s) => {
    const captured = bodies[s.path];
    const page = captured ? { ...s, body: captured.html, lastmod: captured.lastmod } : s;
    return s.path === "/blog" ? blogIndexPage(page, posts) : page;
  });
  return [...pages, ...blogSnapshots(posts)];
}

export async function allSnapshots(): Promise<Snapshot[]> {
  return pagesWith(await loadBlogPosts());
}

/** Refreshes the committed blog copy and public/sitemap.xml (run: bun scripts/refresh-seo.ts). */
export async function refreshSeoFiles(): Promise<number> {
  const posts = await loadBlogPosts();
  fs.writeFileSync(BLOG_FALLBACK, JSON.stringify(posts, null, 1) + "\n");
  const pages = pagesWith(posts);
  fs.writeFileSync(path.resolve(__dirname, "../public/sitemap.xml"), buildSitemap(pages));
  return pages.length;
}

export function staticPagesPlugin(): Plugin {
  let outDir = "dist";
  return {
    name: "alivia-static-pages",
    configResolved(c) { outDir = path.resolve(c.root, c.build.outDir); },
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const route = (ctx.originalUrl ?? ctx.path).split("?")[0].replace(/\/$/, "");
        if (!ctx.server || route !== "/inclinometro") return html;
        return renderInclinometerHead(html, readJson<Snapshot[]>(SNAPSHOTS, []).find((s) => s.path === "/inclinometro"));
      },
    },
    async closeBundle() {
      const indexPath = path.join(outDir, "index.html");
      if (!fs.existsSync(indexPath) || !fs.existsSync(SNAPSHOTS)) return;
      const pages = await allSnapshots();
      // Only indexable pages are public for the fallback guard; noindex pages carry their own robots tag.
      const base = fs.readFileSync(indexPath, "utf8").replace("/*__PUBLIC_PATHS__*/", publicPaths(pages).map((p) => JSON.stringify(p)).join(","));
      for (const s of pages) {
        const target = s.path === "/" ? indexPath : path.join(outDir, s.path, "index.html");
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, s.path === "/inclinometro" ? renderInclinometerHead(base, s) : renderStaticPage(base, s));
      }
      if (!pages.some((s) => s.path === "/")) fs.writeFileSync(indexPath, base);
      fs.writeFileSync(path.join(outDir, "sitemap.xml"), buildSitemap(pages));
    },
  };
}
