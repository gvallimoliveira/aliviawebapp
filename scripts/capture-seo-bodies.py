"""Captures the real headings, text and links of each public page into seo/page-bodies.json.

The build places that HTML inside #root of the page's static file (plugins/staticPagesPlugin.ts),
so crawlers that skip JavaScript read the same content the screen shows.

Run after changing the copy of a public page, with the dev server up:
    python3 scripts/capture-seo-bodies.py            # all pages
    python3 scripts/capture-seo-bodies.py /clinica   # selected pages
A page's lastmod only moves when its main content changes. /blog and the articles are
rebuilt from the published posts on every build and are not captured here.
"""
import asyncio, datetime, hashlib, json, pathlib, sys
from playwright.async_api import async_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parent.parent
SNAPSHOTS = ROOT / "seo" / "page-snapshots.json"
BODIES = ROOT / "seo" / "page-bodies.json"
BASE = "http://localhost:8080"
SKIP = {"/blog", "/links"}

EXTRACT = r"""
() => {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const hrefOf = (a) => {
    const h = a.getAttribute("href") || "";
    if (h.startsWith("/") && !h.startsWith("//")) return h.split("?")[0];
    return /^(https?:|mailto:)/.test(h) ? h : null;
  };
  const inline = (el) => {
    let out = "";
    el.childNodes.forEach((n) => {
      if (n.nodeType === 3) out += esc(n.textContent);
      else if (n.nodeType === 1) {
        const tag = n.tagName.toLowerCase();
        if (["script", "style", "svg", "img"].includes(tag)) return;
        if (tag === "a" && hrefOf(n)) out += `<a href="${esc(hrefOf(n))}">${inline(n)}</a>`;
        else out += " " + inline(n) + " ";
      }
    });
    return out.replace(/\s+/g, " ").replace(/\s+<\/a>/g, "</a>").replace(/(<a [^>]*>)\s+/g, "$1").trim();
  };
  const BLOCK = "h1,h2,h3,p,li";
  const root = document.getElementById("root");
  const hidden = (el) => el.getClientRects().length === 0 || el.closest('[role="dialog"],[aria-hidden="true"],.sr-only');
  const zoneOf = (el) => (el.closest("header") ? "header" : el.closest("footer") ? "footer" : "main");
  const zones = { header: [], main: [], footer: [] };
  const seen = { header: new Set(), footer: new Set() };
  const wrapped = new Set();
  for (const el of root.querySelectorAll(BLOCK + ",a[href]")) {
    if (hidden(el)) continue;
    const zone = zoneOf(el);
    const isBlock = el.matches(BLOCK);
    if (zone !== "main") {
      // Navigation zones keep their links only.
      const links = isBlock ? [] : [el];
      for (const a of links) {
        const h = hrefOf(a); const label = (a.getAttribute("aria-label") || a.textContent || "").replace(/\s+/g, " ").trim();
        if (!h || !label || seen[zone].has(h)) continue;
        seen[zone].add(h); zones[zone].push(`<a href="${esc(h)}">${esc(label)}</a>`);
      }
      continue;
    }
    if (isBlock) {
      if (el.parentElement.closest(BLOCK)) continue;
      let html = inline(el);
      if (!html) continue;
      // A card that is itself a link: its first block carries the link.
      const card = el.closest("a[href]");
      if (card && hrefOf(card) && !wrapped.has(card) && !html.includes("<a ")) { wrapped.add(card); html = `<a href="${esc(hrefOf(card))}">${html}</a>`; }
      zones.main.push({ tag: el.tagName.toLowerCase(), html });
    } else if (!el.closest(BLOCK) && !el.querySelector(BLOCK)) {
      const h = hrefOf(el); const label = inline(el) || esc(el.getAttribute("aria-label") || "");
      if (h && label) zones.main.push({ tag: "p", html: `<a href="${esc(h)}">${label}</a>` });
    }
  }
  const main = []; let inList = false; let last = "";
  for (const item of zones.main) {
    const line = `<${item.tag}>${item.html}</${item.tag}>`;
    if (line === last) continue; last = line;
    if (item.tag === "li" && !inList) { main.push("<ul>"); inList = true; }
    if (item.tag !== "li" && inList) { main.push("</ul>"); inList = false; }
    main.push(line);
  }
  if (inList) main.push("</ul>");
  return { header: zones.header.join(" · "), main: main.join("\n"), footer: zones.footer.join(" · "), h1: [...root.querySelectorAll("h1")].filter((e) => !hidden(e)).map((e) => e.textContent.replace(/\s+/g, " ").trim()) };
}
"""

async def main():
    snapshots = json.loads(SNAPSHOTS.read_text())
    bodies = json.loads(BODIES.read_text()) if BODIES.exists() else {}
    wanted = set(sys.argv[1:])
    today = (datetime.datetime.now(datetime.UTC) - datetime.timedelta(hours=3)).date().isoformat()
    failures = []
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for snap in snapshots:
            path = snap["path"]
            if snap.get("noindex") or path in SKIP or (wanted and path not in wanted):
                continue
            context = await browser.new_context(viewport={"width": 1280, "height": 1800}, locale="pt-BR")
            page = await context.new_page()
            await page.goto(BASE + path)
            await expect(page.locator("#root h1").first).to_be_visible(timeout=20000)
            # Walk the page so sections that mount on scroll are present.
            height = await page.evaluate("document.documentElement.scrollHeight")
            y = 0
            while y < height:
                y += 1500
                # Instant jump, then two frames so in-view observers run before the next step.
                await page.evaluate("y => new Promise(done => { window.scrollTo({ top: y, behavior: 'instant' }); requestAnimationFrame(() => requestAnimationFrame(done)); })", y)
                height = await page.evaluate("document.documentElement.scrollHeight")
            await expect(page.locator("#root footer a[href='/termos']").first).to_be_attached()
            data = await page.evaluate(EXTRACT)
            await context.close()
            expected = snap.get("h1") or snap["title"]
            if data["h1"] != [expected]:
                failures.append(f"{path}: H1 on screen {data['h1']} differs from snapshot [{expected!r}]")
                continue
            html = f"<header><nav>{data['header']}</nav></header>\n<main>\n{data['main']}\n</main>\n<footer><nav>{data['footer']}</nav></footer>"
            digest = hashlib.sha256(data["main"].encode()).hexdigest()[:16]
            previous = bodies.get(path, {})
            lastmod = previous.get("lastmod", today) if previous.get("hash") == digest else today
            bodies[path] = {"html": html, "hash": digest, "lastmod": lastmod}
            print(f"{path}: {len(data['main'])} chars, lastmod {lastmod}")
        await browser.close()
    BODIES.write_text(json.dumps(bodies, ensure_ascii=False, indent=1, sort_keys=True) + "\n")
    if failures:
        print("\n".join(failures)); sys.exit(1)

asyncio.run(main())
