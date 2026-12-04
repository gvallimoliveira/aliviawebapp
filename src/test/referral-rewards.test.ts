import { describe, expect, it } from "vitest";
import {
  REFERRAL_CAP,
  REFERRAL_REWARD_CENTS,
  REFERRED_DISCOUNT_PERCENT,
  pickCheckoutDiscount,
  rewardEligibleAt,
  rewardIsDue,
  underReferralCap,
} from "../../supabase/functions/_shared/referralRewards";

const DAY = 86_400_000;
const paid = Date.parse("2026-12-01T12:00:00Z");

describe("Indique e Ganhe", () => {
  it("pays a fixed R$ 30 to the referrer and 10% to the referred friend", () => {
    expect(REFERRAL_REWARD_CENTS).toBe(3000);
    expect(REFERRED_DISCOUNT_PERCENT).toBe(10);
  });

  it("releases the prize only after the friend's 7-day refund window", () => {
    const eligible = rewardEligibleAt(paid);
    expect(eligible).toBe("2026-12-08T12:00:00.000Z");
    expect(rewardIsDue(eligible, paid + 7 * DAY - 1)).toBe(false);
    expect(rewardIsDue(eligible, paid + 7 * DAY)).toBe(true);
    expect(rewardIsDue(null, paid + 30 * DAY)).toBe(false);
  });

  it("caps prizes at 3 per person every 3 months", () => {
    expect(REFERRAL_CAP).toBe(3);
    const now = Date.parse("2026-12-04T00:00:00Z");
    const recent = (days: number) => new Date(now - days * DAY).toISOString();
    expect(underReferralCap([recent(1), recent(40)], now)).toBe(true);
    expect(underReferralCap([recent(1), recent(40), recent(89)], now)).toBe(false);
    expect(underReferralCap([recent(1), recent(40), recent(91)], now)).toBe(true);
  });

  it("applies one discount per checkout in the agreed order", () => {
    const base = { promotion: false, exitIntent: false, paymentType: "single" as const, referredValid: false, rewardAvailable: false };
    expect(pickCheckoutDiscount({ ...base, promotion: true, exitIntent: true, referredValid: true, rewardAvailable: true })).toBe("promotion");
    expect(pickCheckoutDiscount({ ...base, exitIntent: true, referredValid: true, rewardAvailable: true })).toBe("exit_intent");
    expect(pickCheckoutDiscount({ ...base, referredValid: true, rewardAvailable: true })).toBe("referred");
    expect(pickCheckoutDiscount({ ...base, rewardAvailable: true })).toBe("referrer_reward");
    expect(pickCheckoutDiscount(base)).toBeNull();
  });

  it("gives the referred friend 10% on the quarterly plan too, where exit intent does not apply", () => {
    expect(pickCheckoutDiscount({ promotion: false, exitIntent: true, paymentType: "quarterly", referredValid: true, rewardAvailable: false })).toBe("referred");
    expect(pickCheckoutDiscount({ promotion: false, exitIntent: true, paymentType: "quarterly", referredValid: false, rewardAvailable: true })).toBe("referrer_reward");
  });
});
