import { sanitizeRomRows, type RomRow } from "@/components/assessment/RomTable";
import { sanitizeStrengthRows, type StrengthRow } from "@/components/assessment/StrengthTable";
import type { MeasurementKind } from "@/lib/measurementHistory";

/** Mobility: the assessment's own table stays in `romTable`; later measurements go to `romEntries`. */
export const ROM_KIND: MeasurementKind<RomRow> = {
  tableKey: "romTable",
  entriesKey: "romEntries",
  sanitize: (rows) => sanitizeRomRows(rows as RomRow[]),
  hasValue: (r) => !!(r.leftValue || r.rightValue || r.singleValue),
  blank: (r) => ({
    joint: r.joint,
    leftValue: "",
    rightValue: "",
    ...(r.singleValue !== undefined ? { singleValue: "" } : {}),
  }),
};

/** Strength: `strengthTable` stays with the assessment; later measurements go to `strengthEntries`. */
export const STRENGTH_KIND: MeasurementKind<StrengthRow> = {
  tableKey: "strengthTable",
  entriesKey: "strengthEntries",
  sanitize: (rows) => sanitizeStrengthRows(rows as StrengthRow[]),
  hasValue: (r) => !!(r.leftValue || r.rightValue),
  blank: (r) => ({ movement: r.movement, leftValue: "", rightValue: "", unit: r.unit || "kgf" }) as StrengthRow,
};
