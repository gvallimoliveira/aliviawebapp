/**
 * Cleans a signature image (handwriting and/or stamp) so only the ink remains
 * on a truly transparent background. The paper tone is estimated from the
 * image itself, so phone photos with shaded paper still separate cleanly.
 * Colored stamp inks (blue, violet, red) are kept by chroma even when light;
 * neutral ink is kept by contrast against the paper. Both stay fully legible.
 */
export function estimatePaperLuminance(data: Uint8ClampedArray): number {
  const hist = new Uint32Array(256);
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 20) continue;
    const lum = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    hist[lum]++; n++;
  }
  if (!n) return 255;
  // Paper dominates the frame: take the 75th percentile brightness.
  let acc = 0;
  for (let l = 0; l < 256; l++) { acc += hist[l]; if (acc >= n * 0.75) return l; }
  return 255;
}

export function cleanSignaturePixels(data: Uint8ClampedArray, _threshold = 170): void {
  const paper = estimatePaperLuminance(data);
  const cut = Math.max(60, Math.min(paper - 45, 185));
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
    if (a < 20) { data[i + 3] = 0; continue; }
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const darkAlpha = lum < cut ? Math.round(((cut - lum) / cut) * 255 * 2.2) : 0;
    if (sat >= 40 && lum < paper - 8) {
      // Colored stamp/pen ink: preserve by chroma, never fade into a watermark
      const alpha = Math.max(darkAlpha, Math.min(255, sat * 4), 150);
      data[i + 3] = Math.min(a, alpha);
    } else if (lum < cut) {
      data[i + 3] = Math.min(a, Math.min(255, Math.max(darkAlpha, 90)));
    } else {
      data[i + 3] = 0;
    }
  }
}
export async function cleanSignatureBlob(src: Blob): Promise<Blob> {
  const url = URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image();
      el.onload = () => res(el);
      el.onerror = rej;
      el.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    cleanSignaturePixels(imgData.data);
    ctx.putImageData(imgData, 0, 0);

    const bounds = signatureInkBounds(imgData.data, canvas.width, canvas.height);
    let out = canvas;
    if (bounds) {
      out = document.createElement("canvas");
      out.width = bounds.width; out.height = bounds.height;
      out.getContext("2d")!.drawImage(canvas, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height);
    }
    return await new Promise<Blob>((res, rej) =>
      out.toBlob((b) => (b ? res(b) : rej(new Error("png"))), "image/png"),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Ignore isolated scanner specks and thin edge rules, not stamp letters or strokes. */
export function signatureInkBounds(data: Uint8ClampedArray, w: number, h: number) {
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  const parts: Array<{ count: number; x: number; y: number; right: number; bottom: number }> = [];
  let largest = 0;
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || data[start * 4 + 3] < 20) continue;
    let head = 0, tail = 1, count = 0, x = w, y = h, right = -1, bottom = -1;
    queue[0] = start; seen[start] = 1;
    while (head < tail) {
      const pos = queue[head++], px = pos % w, py = Math.floor(pos / w);
      count++; x = Math.min(x, px); y = Math.min(y, py); right = Math.max(right, px); bottom = Math.max(bottom, py);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = px + dx, ny = py + dy;
        if (nx < 0 || nx >= w || ny < 0 || ny >= h) continue;
        const next = ny * w + nx;
        if (!seen[next] && data[next * 4 + 3] >= 20) { seen[next] = 1; queue[tail++] = next; }
      }
    }
    const edgeRule = (y <= 2 || bottom >= h - 3) && bottom - y < 3 && right - x > w / 4;
    if (!edgeRule) { parts.push({ count, x, y, right, bottom }); largest = Math.max(largest, count); }
  }
  const keep = parts.filter((p) => p.count >= Math.max(4, largest * 0.001));
  if (!keep.length) return null;
  const pad = 8;
  const x = Math.max(0, Math.min(...keep.map((p) => p.x)) - pad);
  const y = Math.max(0, Math.min(...keep.map((p) => p.y)) - pad);
  return { x, y, width: Math.min(w, Math.max(...keep.map((p) => p.right)) + pad + 1) - x,
    height: Math.min(h, Math.max(...keep.map((p) => p.bottom)) + pad + 1) - y };
}

/** Presentation-only recrop of old images: never changes the stored original or ink colours. */
export async function trimSignatureBlob(src: Blob): Promise<Blob> {
  const url = URL.createObjectURL(src);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image(); el.onload = () => resolve(el); el.onerror = reject; el.src = url;
    });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!; ctx.drawImage(img, 0, 0);
    const bounds = signatureInkBounds(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
    if (!bounds) return src;
    const out = document.createElement('canvas'); out.width = bounds.width; out.height = bounds.height;
    out.getContext('2d')!.drawImage(c, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height);
    return await new Promise<Blob>((resolve, reject) => out.toBlob((b) => b ? resolve(b) : reject(new Error('png')), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}

export async function signatureForDisplay(dataUrl: string): Promise<string> {
  try {
    const blob = await trimSignatureBlob(await (await fetch(dataUrl)).blob());
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result as string); reader.onerror = reject; reader.readAsDataURL(blob);
    });
  } catch { return dataUrl; }
}
