export type BenefitClaimStatus = "claimed" | "invalid" | "locked" | "none";

/** Codes are shown in upper case without separators; accept what people paste. */
export const normalizeBenefitCode = (raw: string) => raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();

export const hasOpenClaim = (rows: { locked: boolean }[] | null | undefined) =>
  !!rows?.some((r) => !r.locked);
