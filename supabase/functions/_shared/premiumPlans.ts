import { WITHDRAWAL_DAYS } from "./cancellationPolicy.ts";

// Patient Premium plans. One source for checkout, access checks and the paid
// AI gate, so the plan sold and the plan recognised never diverge.
// The subscription sold today is quarterly; the retired monthly product stays
// recognised so an old subscription keeps working until it ends.

export const PREMIUM_SINGLE_PRICE_ID = "price_1TBkbt2HgVhVBE8Uu2a9zsjb";
export const PREMIUM_QUARTERLY_PRICE_ID = "price_1UinjE2HgVhVBE8UlnYsf7oO";
export const PREMIUM_QUARTERLY_PRODUCT_ID = "prod_VkIJur29ec3iPT";
export const LEGACY_PREMIUM_MONTHLY_PRICE_ID = "price_1TBkbt2HgVhVBE8UWGL7zPGZ";
export const LEGACY_PREMIUM_MONTHLY_PRODUCT_ID = "prod_U9PZeaM93PlMwb";

/** Complete assessments included in each paid period. */
export const QUARTERLY_ASSESSMENTS = 6;
export const LEGACY_MONTHLY_ASSESSMENTS = 2;
/** A single purchase follows its 12-week plan: daily check-in for 84 days. */
export const SINGLE_CHECKIN_DAYS = 84;

/** During the refund window of a first purchase only part of the period's assessments is open,
 * so the whole package cannot be used up and then refunded in full. */
export const WITHDRAWAL_ASSESSMENTS = 2;

export type PremiumPaymentType = "quarterly" | "single";

/** Anything other than an explicit single purchase is the subscription ("monthly" from older screens included). */
export const premiumPaymentType = (value: unknown): PremiumPaymentType => (value === "single" ? "single" : "quarterly");

/** Checkout metadata values that identify a patient Premium purchase. */
export const isPremiumPaymentType = (value: unknown): boolean =>
  value === "quarterly" || value === "single" || value === "monthly";

type SubLike = {
  start_date?: number | null;
  created?: number | null;
  current_period_start?: number | null;
  current_period_end?: number | null;
  items?: { data?: Array<{ current_period_start?: number | null; current_period_end?: number | null; price?: { product?: unknown } | null }> } | null;
};

const productOf = (sub: SubLike): string | null => {
  for (const item of sub.items?.data ?? []) {
    const p = item.price?.product;
    const id = typeof p === "string" ? p : (p as { id?: string } | null)?.id;
    if (id === PREMIUM_QUARTERLY_PRODUCT_ID || id === LEGACY_PREMIUM_MONTHLY_PRODUCT_ID) return id;
  }
  return null;
};

export const isPremiumSubscription = (sub: SubLike): boolean => productOf(sub) !== null;

export const assessmentLimit = (sub: SubLike): number =>
  productOf(sub) === LEGACY_PREMIUM_MONTHLY_PRODUCT_ID ? LEGACY_MONTHLY_ASSESSMENTS : QUARTERLY_ASSESSMENTS;

/** Assessments open right now. Inside the first 7 days of a quarterly subscription the limit is 2;
 * `moreAt` tells when the rest of the period opens. Renewals and the retired monthly plan are not capped. */
export function assessmentAllowance(sub: SubLike, nowMs: number = Date.now()): { limit: number; moreAt: string | null } {
  const limit = assessmentLimit(sub);
  const startSec = sub.start_date ?? sub.created;
  if (productOf(sub) !== PREMIUM_QUARTERLY_PRODUCT_ID || typeof startSec !== "number" || !Number.isFinite(startSec)) {
    return { limit, moreAt: null };
  }
  const opensAt = startSec * 1000 + WITHDRAWAL_DAYS * 86_400_000;
  return nowMs <= opensAt
    ? { limit: Math.min(limit, WITHDRAWAL_ASSESSMENTS), moreAt: new Date(opensAt).toISOString() }
    : { limit, moreAt: null };
}

/** Paid period in ISO dates. Newer Stripe versions report it on the item, older ones on the subscription. */
export function subscriptionPeriod(sub: SubLike): { start: string | null; end: string | null } {
  const item = sub.items?.data?.[0];
  const iso = (seconds: number | null | undefined) =>
    typeof seconds === "number" && Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString() : null;
  return {
    start: iso(sub.current_period_start ?? item?.current_period_start),
    end: iso(sub.current_period_end ?? item?.current_period_end),
  };
}

export function subscriptionAccess(used: number, limit: number) {
  const hasAccess = used < limit;
  return { has_access: hasAccess, can_redo: hasAccess && used >= 1, assessments_used: used, max_assessments: limit };
}

/** Last day of check-in follow-up for a single purchase; null when the purchase date is unknown. */
export function singleCheckinUntil(paidAt: string | null | undefined): string | null {
  const start = paidAt ? new Date(paidAt).getTime() : NaN;
  return Number.isFinite(start) ? new Date(start + SINGLE_CHECKIN_DAYS * 86_400_000).toISOString() : null;
}
