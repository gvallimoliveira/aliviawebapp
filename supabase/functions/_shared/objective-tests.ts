// Shared helpers to format objective test data (dynamometry / ROM) for AI prompts.
import { shoulderTromPromptBlock } from "./shoulderTrom.ts";

export const num = (v: unknown): number | null => {
  if (v == null) return null;
  const n = typeof v === "number" ? v : parseFloat(String(v).replace(",", "."));
  return isFinite(n) ? n : null;
};

export const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * A mobility value as the report's mobility table prints it: a lone number is an angle and becomes
 * whole degrees ("68.3" → "68°"); anything typed with a unit or a remark ("12 cm", "90° com dor") stays as typed.
 */
export const wholeDegrees = (raw: unknown): string => {
  const typed = String(raw ?? "").trim();
  if (!typed) return "—";
  if (!/^-?\d+(?:[.,]\d+)?\s*°?$/.test(typed)) return typed;
  const n = num(typed.replace("°", ""));
  return n == null ? typed : `${Math.round(n)}°`;
};

/** Fixed system rule: angles in the text match the mobility table of the report. */
export const WHOLE_DEGREES_RULE =
  "- ANGLES: write every joint angle as a whole number of degrees with the ° sign, exactly as supplied in the data (the values are already rounded like the mobility table of the report). Never write decimal degrees (\"68,3°\", \"68.3°\") and never recompute a change, difference or percentage that the data already supplies.";

/** Asymmetry (%) between two values, relative to the greater one. */
export const asymmetryPct = (a: number | null, b: number | null): number | null => {
  if (a == null || b == null || a <= 0 || b <= 0) return null;
  return Math.round((Math.abs(a - b) / Math.max(a, b)) * 100);
};

export const sideStats = (value: unknown, trials: unknown) => {
  const list = Array.isArray(trials) ? trials : [];
  const nums = list.map((t: any) => num(t?.value ?? t)).filter((n): n is number => n != null && n > 0);
  const times = list.map((t: any) => num(t?.timeToPeak)).filter((n): n is number => n != null && n > 0);
  if (nums.length === 0) {
    const single = num(value);
    const ok = single != null && single > 0;
    return {
      // A consolidated value does not say how many trials produced it: the count stays unknown.
      count: null as number | null,
      best: ok ? round1(single!) : null,
      mean: ok ? round1(single!) : null,
      cv: null as number | null,
      meanTimeToPeak: null as number | null,
      trials: [] as string[],
    };
  }
  const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
  let cv: number | null = null;
  if (nums.length > 1 && mean > 0) {
    const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / (nums.length - 1);
    cv = Math.round((Math.sqrt(variance) / mean) * 1000) / 10;
  }
  return {
    count: nums.length,
    best: round1(Math.max(...nums)),
    mean: round1(mean),
    cv,
    meanTimeToPeak: times.length > 0 ? Math.round((times.reduce((a, b) => a + b, 0) / times.length) * 100) / 100 : null,
    trials: list
      .map((t: any) => {
        const v = num(t?.value ?? t);
        if (v == null) return null;
        const tp = num(t?.timeToPeak);
        return `${round1(v)} kgf${tp != null ? ` @ ${tp}s` : ""}`;
      })
      .filter((s): s is string => !!s),
  };
};

const normTxt = (t: string) =>
  String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const PAIRS = [
  {
    title: "Shoulder — internal vs external rotation",
    region: /(ombro|shoulder|hombro)/,
    aLabel: "internal rotation",
    aRe: /(rotac|rotat).*(intern|medial)|(intern|medial).*(rotac|rotat)/,
    bLabel: "external rotation",
    bRe: /(rotac|rotat).*(extern|lateral)|(extern|lateral).*(rotac|rotat)/,
  },
  { title: "Knee — extension vs flexion", region: /(joelho|knee|rodilla)/, aLabel: "extension", aRe: /(exten)/, bLabel: "flexion", bRe: /(flex)/ },
  { title: "Hip — extension vs flexion", region: /(quadril|hip|cadera)/, aLabel: "extension", aRe: /(exten)/, bLabel: "flexion", bRe: /(flex)/ },
  { title: "Hip — adduction vs abduction", region: /(quadril|hip|cadera)/, aLabel: "adduction", aRe: /(aducao|aducc|adduc|aduc)/, bLabel: "abduction", bRe: /(abduc)/ },
];

/** Intra-side agonist/antagonist balance for the known movement pairs. */
export const agonistAntagonist = (rows: any[]) => {
  const out: Array<{
    title: string; aLabel: string; bLabel: string;
    left: { a: number | null; b: number | null; asym: number | null };
    right: { a: number | null; b: number | null; asym: number | null };
  }> = [];
  for (const pair of PAIRS) {
    const find = (re: RegExp, isAdduction: boolean) =>
      rows.find((r: any) => {
        const m = normTxt(r?.movement);
        if (isAdduction && /abduc/.test(m)) return false;
        return pair.region.test(m) && re.test(m);
      });
    const rowA = find(pair.aRe, pair.aLabel === "adduction");
    const rowB = find(pair.bRe, false);
    if (!rowA || !rowB) continue;
    const side = (which: "left" | "right") => {
      const sa = sideStats(which === "left" ? rowA.leftValue : rowA.rightValue, which === "left" ? rowA.leftTrials : rowA.rightTrials);
      const sb = sideStats(which === "left" ? rowB.leftValue : rowB.rightValue, which === "left" ? rowB.leftTrials : rowB.rightTrials);
      return { a: sa.mean, b: sb.mean, asym: asymmetryPct(sa.mean, sb.mean) };
    };
    out.push({ title: pair.title, aLabel: pair.aLabel, bLabel: pair.bLabel, left: side("left"), right: side("right") });
  }
  return out;
};

/** Text block describing dynamometry rows (or null when nothing usable). */
export const describeStrength = (rows: unknown): string | null => {
  const strength = Array.isArray(rows) ? rows.filter((r: any) => r?.movement || r?.leftValue || r?.rightValue) : [];
  if (strength.length === 0) return null;
  const rowLines = strength.map((r: any) => {
    const L = sideStats(r.leftValue, r.leftTrials);
    const R = sideStats(r.rightValue, r.rightTrials);
    const asym = asymmetryPct(L.mean, R.mean);
    const fmt = (s: ReturnType<typeof sideStats>) =>
      s.mean == null
        ? "—"
        : s.count == null
        ? `registered value ${s.best} kgf; individual trials and mean not documented`
        : `mean ${s.mean} kgf, best ${s.best} kgf, ${s.count} trial(s)${s.cv != null ? `, CV ${s.cv}%` : ""}${s.meanTimeToPeak != null ? `, mean time to peak ${s.meanTimeToPeak}s` : ""}${s.trials.length ? ` [trials: ${s.trials.join(", ")}]` : ""}`;
    return `    • ${r.movement || "?"}\n        - Left: ${fmt(L)}\n        - Right: ${fmt(R)}\n        - L/R asymmetry (by mean): ${asym != null ? `${asym}%${asym > 10 ? " → above 10% (limb symmetry below 90%)" : " → within 10%"}` : "not computable"}`;
  });
  const parts = [
    `DYNAMOMETRY (kgf) — single source for strength; ignore strength numbers repeated in free text. Side difference above 10% is the usual limb-symmetry reference for strength: describe it with the numbers and read it with dominance, task and trial quality, never as a stand-alone criterion. Never state a number of trials that is not documented. CV >15% = poor reproducibility:\n${rowLines.join("\n")}`,
  ];
  const pairs = agonistAntagonist(strength);
  if (pairs.length > 0) {
    parts.push(
      `AGONIST/ANTAGONIST BALANCE (same side, same >10% threshold):\n${pairs
        .map(
          (p) =>
            `    • ${p.title}: LEFT ${p.aLabel} ${p.left.a ?? "—"} kgf vs ${p.bLabel} ${p.left.b ?? "—"} kgf${p.left.asym != null ? ` → ${p.left.asym}%${p.left.asym > 10 ? " (IMBALANCE)" : ""}` : ""} | RIGHT ${p.aLabel} ${p.right.a ?? "—"} kgf vs ${p.bLabel} ${p.right.b ?? "—"} kgf${p.right.asym != null ? ` → ${p.right.asym}%${p.right.asym > 10 ? " (IMBALANCE)" : ""}` : ""}`,
        )
        .join("\n")}`,
    );
  }
  return parts.join("\n");
};

/** Side difference of two lone angles in the whole degrees printed; mobility carries no percentage. */
export const romDifference = (left: unknown, right: unknown): string => {
  const lone = (raw: unknown) => {
    const typed = String(raw ?? "").trim();
    if (!/^-?\d+(?:[.,]\d+)?\s*°?$/.test(typed)) return null;
    const n = num(typed.replace("°", ""));
    return n == null ? null : Math.round(n);
  };
  const l = lone(left), r = lone(right);
  return l == null || r == null ? "" : ` | L/R difference ${Math.abs(l - r)}°`;
};

/** Fixed rule: mobility is read in degrees; a percentage difference is a strength/hop metric only. */
export const ROM_DEGREES_RULE =
  "- MOBILITY: describe side differences of range of motion and flexibility in degrees, as supplied. Never convert them into a percentage, never call a mobility difference relevant because of a percentage, and never grade a flexibility test whose protocol and reference are not documented.";

/** Text block describing ROM rows (or null when nothing usable). */
export const describeRom = (rows: unknown): string | null => {
  const rom = Array.isArray(rows) ? rows.filter((r: any) => r?.joint || r?.leftValue || r?.rightValue) : [];
  if (rom.length === 0) return null;
  return `RANGE OF MOTION (ROM) AND MUSCLE FLEXIBILITY (angles in whole degrees; side difference in degrees, no percentage; other values as written):\n${rom
    .map((r: any) => {
      return `    • ${r.joint || "?"}: L ${wholeDegrees(r.leftValue)} | R ${wholeDegrees(r.rightValue)}${romDifference(r.leftValue, r.rightValue)}${r.notes ? ` | notes: ${r.notes}` : ""}`;
    })
    .join("\n")}${romDerivedBlock(rom)}`;
};

/** Measures derived from the mobility rows (shoulder total rotation arc), as extra lines after the table. */
export const romDerivedBlock = (rows: unknown): string => {
  const trom = shoulderTromPromptBlock(rows);
  return trom ? `\n${trom}` : "";
};
