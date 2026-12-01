// Side-to-side difference of one ROM/flexibility row, computed on display only (never stored), with the
// same rule as the public inclinometer comparison: the difference in the row's unit is the primary result
// and the percentage is relative to the larger side.
export type RomSideDifference = {
  difference: number;
  unit: '°' | 'cm' | 'mm' | '';
  /** null when a relative figure has no meaning: larger side is 0 or a side is negative. */
  percent: number | null;
  smaller: 'left' | 'right' | null;
};

const VALUE = /^(-?\d+(?:[.,]\d+)?)\s*(°|º|graus?|grados?|degrees?|deg|cm|mm)?$/i;
const unitOf = (raw?: string): RomSideDifference['unit'] | null => {
  if (!raw) return '';
  const u = raw.toLowerCase();
  return u === 'cm' || u === 'mm' ? u : '°';
};
// Only a lone number with an optional unit is read; ranges, notes or words ("Normal", "90° com dor") are
// left alone rather than guessed.
function parseSide(value: unknown): { n: number; unit: RomSideDifference['unit'] } | null {
  const m = VALUE.exec(String(value ?? '').trim());
  if (!m) return null;
  const n = Number(m[1].replace(',', '.'));
  return Number.isFinite(n) ? { n, unit: unitOf(m[2]) as RomSideDifference['unit'] } : null;
}
// A unit written in the movement name, e.g. "Sentar e alcançar (cm)", applies when the values carry none.
const labelUnit = (joint?: string): RomSideDifference['unit'] => {
  const m = /\((°|cm|mm)\)\s*$/i.exec(String(joint ?? '').trim());
  return m ? (m[1].toLowerCase() as RomSideDifference['unit']) : '';
};

export function romSideDifference(row: { joint?: string; leftValue?: string; rightValue?: string } | null | undefined): RomSideDifference | null {
  const left = parseSide(row?.leftValue), right = parseSide(row?.rightValue);
  if (!left || !right) return null;
  if (left.unit && right.unit && left.unit !== right.unit) return null;
  const unit = left.unit || right.unit || labelUnit(row?.joint);
  const difference = Math.round(Math.abs(left.n - right.n) * 10) / 10;
  const larger = Math.max(left.n, right.n);
  const percent = left.n < 0 || right.n < 0 || larger <= 0 ? null : Math.round(Math.abs(left.n - right.n) / larger * 100);
  return { difference, unit, percent, smaller: difference === 0 ? null : left.n < right.n ? 'left' : 'right' };
}

/** "6°", "2 cm", "1,5°": decimal comma outside English. */
export function formatRomDifference(d: RomSideDifference, lang: string): string {
  const n = Number.isInteger(d.difference) ? String(d.difference) : d.difference.toFixed(1);
  const text = lang === 'en' ? n : n.replace('.', ',');
  return d.unit === '°' ? `${text}°` : d.unit ? `${text} ${d.unit}` : text;
}
