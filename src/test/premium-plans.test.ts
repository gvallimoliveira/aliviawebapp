import { describe, expect, it } from "vitest";
import {
  PREMIUM_QUARTERLY_PRICE_ID, PREMIUM_QUARTERLY_PRODUCT_ID, LEGACY_PREMIUM_MONTHLY_PRODUCT_ID,
  assessmentAllowance, assessmentLimit, isPremiumPaymentType, isPremiumSubscription, premiumPaymentType,
  singleCheckinUntil, subscriptionAccess, subscriptionPeriod,
} from "../../supabase/functions/_shared/premiumPlans";
import { PREMIUM_QUARTERLY_ASSESSMENTS, PREMIUM_QUARTERLY_PRICE, PREMIUM_QUARTERLY_STRIPE, isPremiumSubscriber, toPremiumPaymentType } from "@/constants/pricing";
import { canUseSelfCheckin } from "@/lib/selfCheckin";

const quarterly = { items: { data: [{ price: { product: PREMIUM_QUARTERLY_PRODUCT_ID }, current_period_start: 1_800_000_000, current_period_end: 1_807_776_000 }] } };

describe("patient quarterly plan", () => {
  it("charges R$ 197 and the screens use the same Stripe ids as the server", () => {
    expect(PREMIUM_QUARTERLY_PRICE).toBe(197);
    expect(PREMIUM_QUARTERLY_STRIPE).toEqual({ product_id: PREMIUM_QUARTERLY_PRODUCT_ID, price_id: PREMIUM_QUARTERLY_PRICE_ID });
  });
  it("sells the quarterly plan for anything that is not a single purchase, old 'monthly' requests included", () => {
    expect(premiumPaymentType("quarterly")).toBe("quarterly");
    expect(premiumPaymentType("monthly")).toBe("quarterly");
    expect(premiumPaymentType(undefined)).toBe("quarterly");
    expect(premiumPaymentType("single")).toBe("single");
    expect(toPremiumPaymentType("monthly")).toBe("quarterly");
    expect(toPremiumPaymentType(undefined)).toBe("single");
  });
  it("recognises quarterly and single checkouts, and nothing else, as patient Premium", () => {
    expect(["quarterly", "single", "monthly"].every(isPremiumPaymentType)).toBe(true);
    expect(isPremiumPaymentType("pro_subscription")).toBe(false);
    expect(isPremiumPaymentType(undefined)).toBe(false);
  });
  it("recognises the quarterly subscription and a retired monthly one, not other products", () => {
    expect(isPremiumSubscription(quarterly)).toBe(true);
    expect(isPremiumSubscription({ items: { data: [{ price: { product: LEGACY_PREMIUM_MONTHLY_PRODUCT_ID } }] } })).toBe(true);
    expect(isPremiumSubscription({ items: { data: [{ price: { product: "prod_UHdISwfBcfWftS" } }] } })).toBe(false);
  });
  it("includes up to 6 complete assessments per 3-month period", () => {
    expect(assessmentLimit(quarterly)).toBe(6);
    expect(PREMIUM_QUARTERLY_ASSESSMENTS).toBe(6);
    expect(subscriptionAccess(5, 6)).toMatchObject({ has_access: true, can_redo: true, max_assessments: 6 });
    expect(subscriptionAccess(6, 6)).toMatchObject({ has_access: false, can_redo: false });
    expect(subscriptionAccess(0, 6)).toMatchObject({ has_access: true, can_redo: false });
  });
  it("reads the paid period from the subscription item when the top-level dates are absent", () => {
    expect(subscriptionPeriod(quarterly)).toEqual({ start: new Date(1_800_000_000_000).toISOString(), end: new Date(1_807_776_000_000).toISOString() });
    expect(subscriptionPeriod({})).toEqual({ start: null, end: null });
  });
  it("counts the app's subscriber screens for quarterly and legacy monthly, not single", () => {
    expect(isPremiumSubscriber("quarterly")).toBe(true);
    expect(isPremiumSubscriber("monthly")).toBe(true);
    expect(isPremiumSubscriber("single")).toBe(false);
    expect(isPremiumSubscriber(null)).toBe(false);
  });
});

describe("single purchase check-in lasts 12 weeks", () => {
  const paid = "2026-01-01T12:00:00.000Z";
  const until = singleCheckinUntil(paid)!;
  it("ends 84 days after payment", () => {
    expect(until).toBe("2026-03-26T12:00:00.000Z");
    expect(singleCheckinUntil(null)).toBeNull();
  });
  it("keeps the check-in inside the 12 weeks and hides it afterwards", () => {
    const base = { linked: false, hasPremium: true, subscriptionType: "single", checkinUntil: until };
    expect(canUseSelfCheckin({ ...base, now: Date.parse("2026-03-26T11:00:00.000Z") })).toBe(true);
    expect(canUseSelfCheckin({ ...base, now: Date.parse("2026-03-27T00:00:00.000Z") })).toBe(false);
  });
  it("never expires for a subscriber or when the purchase date is unknown", () => {
    const late = Date.parse("2027-01-01T00:00:00.000Z");
    expect(canUseSelfCheckin({ linked: false, hasPremium: true, subscriptionType: "quarterly", checkinUntil: until, now: late })).toBe(true);
    expect(canUseSelfCheckin({ linked: false, hasPremium: true, subscriptionType: "single", checkinUntil: null, now: late })).toBe(true);
  });
  it("opens only 2 assessments during the first 7 days of the quarterly plan, then all 6", () => {
    const start = 1_800_000_000;
    const sub = { ...quarterly, start_date: start };
    const day = 86_400_000;
    const first = assessmentAllowance(sub, start * 1000 + 3 * day);
    expect(first.limit).toBe(2);
    expect(first.moreAt).toBe(new Date(start * 1000 + 7 * day).toISOString());
    expect(subscriptionAccess(2, first.limit)).toMatchObject({ has_access: false, max_assessments: 2 });
    expect(subscriptionAccess(1, first.limit)).toMatchObject({ has_access: true });
    expect(assessmentAllowance(sub, start * 1000 + 7 * day).limit).toBe(2);
    expect(assessmentAllowance(sub, start * 1000 + 7 * day + 1)).toEqual({ limit: 6, moreAt: null });
    // A renewal period is long past the first purchase: no cap.
    expect(assessmentAllowance(sub, start * 1000 + 100 * day).limit).toBe(6);
    // The retired monthly plan keeps its own limit.
    expect(assessmentAllowance({ start_date: start, items: { data: [{ price: { product: LEGACY_PREMIUM_MONTHLY_PRODUCT_ID } }] } }, start * 1000 + day)).toEqual({ limit: 2, moreAt: null });
  });
});
