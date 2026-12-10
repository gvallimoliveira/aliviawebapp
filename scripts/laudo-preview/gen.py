"""Gera as três prévias do laudo profissional (dados fictícios) no navegador, com o dev server no ar.
Uso: python3 scripts/laudo-preview/gen.py <pasta de saída>"""
import asyncio, base64, sys
from pathlib import Path
from playwright.async_api import async_playwright

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/laudo")
OUT.mkdir(parents=True, exist_ok=True)
JS = (Path(__file__).parent / "scenarios.js").read_text()

async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        page = await (await browser.new_context(viewport={"width": 1280, "height": 1800})).new_page()
        page.on("pageerror", lambda e: print("PAGEERROR:", e))
        page.on("console", lambda m: m.type == "error" and print("CONSOLE ERROR:", m.text[:300]))
        await page.goto("http://localhost:8080/inclinometro", wait_until="domcontentloaded")
        await page.add_script_tag(content=JS)
        result = await page.evaluate("""async () => {
          const c = document.createElement('canvas'); c.width = 600; c.height = 180;
          const g = c.getContext('2d'); g.strokeStyle = '#1a2a44'; g.lineWidth = 5; g.lineCap = 'round';
          g.beginPath(); g.moveTo(30, 120);
          g.bezierCurveTo(60, 10, 110, 170, 150, 80); g.bezierCurveTo(170, 30, 200, 160, 240, 90);
          g.bezierCurveTo(270, 40, 300, 150, 340, 85); g.bezierCurveTo(380, 30, 420, 150, 470, 70);
          g.bezierCurveTo(500, 40, 540, 120, 570, 95); g.stroke();
          const signature = c.toDataURL('image/png');
          const m = await import('/src/utils/generatePdf.ts');
          const sc = window.buildScenarios(signature);
          const out = {};
          for (const key of Object.keys(sc)) {
            const blob = await m.generateAssessmentPdfBlob(sc[key]);
            const buf = new Uint8Array(await blob.arrayBuffer());
            let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
            out[key] = btoa(s);
          }
          return out;
        }""")
        for key, b64 in result.items():
            (OUT / f"laudo_{key}.pdf").write_bytes(base64.b64decode(b64))
            print("saved", key, len(b64))
        await browser.close()

asyncio.run(main())
