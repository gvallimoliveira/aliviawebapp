import { describe, it, expect } from "vitest";
import { cleanSignaturePixels } from "@/lib/cleanSignature";

const px = (rgb: number[], times: number) => Array.from({ length: times }, () => [...rgb, 255]).flat();

describe("signature + stamp", () => {
  it("keeps light blue stamp ink and fine gray stamp text fully visible on white paper", () => {
    const d = new Uint8ClampedArray([...px([255, 255, 255], 10), ...px([110, 140, 220], 1), ...px([140, 140, 140], 1), ...px([20, 20, 20], 1)]);
    cleanSignaturePixels(d);
    expect(d[3]).toBe(0);
    expect(d[10 * 4 + 3]).toBeGreaterThanOrEqual(150);
    expect(d[11 * 4 + 3]).toBeGreaterThanOrEqual(90);
    expect(d[12 * 4 + 3]).toBeGreaterThan(200);
  });
  it("removes shaded paper in phone photos while keeping stamp and handwriting", () => {
    const d = new Uint8ClampedArray([...px([190, 188, 185], 10), ...px([90, 60, 150], 1), ...px([60, 60, 60], 1)]);
    cleanSignaturePixels(d);
    expect(d[3]).toBe(0);
    expect(d[10 * 4 + 3]).toBeGreaterThanOrEqual(150);
    expect(d[11 * 4 + 3]).toBeGreaterThan(90);
  });
});

import { signatureInkBounds } from '@/lib/cleanSignature';
describe('signature ink crop', () => {
  it('keeps stamp and handwriting but ignores remote scanner specks and the bottom edge rule', () => {
    const w = 200, h = 180, d = new Uint8ClampedArray(w * h * 4);
    const rect = (x: number, y: number, rw: number, rh: number) => {
      for (let yy = y; yy < y + rh; yy++) for (let xx = x; xx < x + rw; xx++) d[(yy * w + xx) * 4 + 3] = 255;
    };
    rect(40, 10, 100, 3); // signature
    rect(60, 25, 60, 20); // stamp
    rect(2, 150, 1, 1); rect(0, 179, 200, 1); // scanner residue
    expect(signatureInkBounds(d, w, h)).toEqual({ x: 32, y: 2, width: 116, height: 51 });
  });
  it('keeps a separate stamp, never crops only to the largest connected stroke', () => {
    const w = 100, h = 100, d = new Uint8ClampedArray(w * h * 4);
    for (const [x, y] of [[20, 10], [60, 60]]) for (let yy = y; yy < y + 10; yy++) for (let xx = x; xx < x + 10; xx++) d[(yy * w + xx) * 4 + 3] = 255;
    expect(signatureInkBounds(d, w, h)).toEqual({ x: 12, y: 2, width: 66, height: 76 });
  });
  it('does not invent ink in an empty transparent image', () => {
    expect(signatureInkBounds(new Uint8ClampedArray(400), 10, 10)).toBeNull();
  });
});
