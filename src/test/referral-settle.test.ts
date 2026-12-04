import { describe, expect, it } from "vitest";
import { settleReferralRewards } from "../../supabase/functions/_shared/referralRewards";
import { PREMIUM_QUARTERLY_PRODUCT_ID } from "../../supabase/functions/_shared/premiumPlans";

type Row = Record<string, any>;
// Minimal in-memory stand-in for the service client: just the calls the settle routine makes.
function fakeAdmin(rows: Row[], users: Row[]) {
  const query = (table: string) => {
    const filters: Array<(r: Row) => boolean> = [];
    let patch: Row | null = null;
    let head = false;
    const run = () => {
      const hit = (table === "referral_rewards" ? rows : []).filter(r => filters.every(f => f(r)));
      if (patch) hit.forEach(r => Object.assign(r, patch));
      return { data: head ? null : hit.map(r => ({ ...r })), count: hit.length, error: null };
    };
    const q: any = {
      select: (_c?: string, o?: { head?: boolean }) => { if (o?.head) head = true; return q; },
      update: (p: Row) => { patch = p; return q; },
      eq: (k: string, v: any) => { filters.push(r => r[k] === v); return q; },
      in: (k: string, v: any[]) => { filters.push(r => v.includes(r[k])); return q; },
      lte: (k: string, v: string) => { filters.push(r => r[k] != null && r[k] <= v); return q; },
      order: () => q,
      limit: () => q,
      then: (ok: (v: any) => any) => Promise.resolve(run()).then(ok),
    };
    return q;
  };
  return { from: query, auth: { admin: { getUserById: async (id: string) => ({ data: { user: users.find(u => u.id === id) } }) } } };
}

const NOW = Date.parse("2026-12-20T12:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const DAY = 86_400_000;
const sub = (id: string, product: string, extra: Row = {}) => ({ id, status: "active", discounts: [], cancel_at_period_end: false, metadata: {}, items: { data: [{ price: { product }, current_period_start: (NOW - 10 * DAY) / 1000 }] }, ...extra });

function fakeStripe(o: { sessions?: Record<string, Row>; subs?: Row[] }) {
  const updates: Array<{ id: string; params: Row }> = [];
  return {
    updates,
    checkout: { sessions: { retrieve: async (id: string) => o.sessions?.[id] ?? { mode: "payment", payment_status: "paid", payment_intent: { latest_charge: { refunded: false, amount_refunded: 0 } } } } },
    customers: { list: async () => ({ data: [{ id: "cus_1", created: 0, metadata: { user_id: "referrer" } }] }), update: async () => ({}) },
    subscriptions: {
      list: async () => ({ data: o.subs ?? [] }),
      retrieve: async (id: string) => (o.subs ?? []).find(s => s.id === id),
      update: async (id: string, params: Row) => { updates.push({ id, params }); return {}; },
    },
    coupons: { create: async (p: Row) => ({ id: "coupon_1", ...p }) },
  };
}
const users = [{ id: "referrer", email: "a@b.c", created_at: "2026-01-01T00:00:00Z" }];
const pending = (id: string, extra: Row = {}) => ({ id, referrer_user_id: "referrer", status: "pending", reward_cents: 3000, source_session_id: `cs_${id}`, eligible_at: iso(NOW - DAY), rewarded_at: null, ...extra });

describe("settleReferralRewards", () => {
  it("releases a kept purchase, voids a refunded one and leaves one still inside the 7 days", async () => {
    const rows = [pending("kept"), pending("refunded"), pending("early", { eligible_at: iso(NOW + DAY) })];
    const stripe = fakeStripe({ sessions: { cs_refunded: { mode: "payment", payment_intent: { latest_charge: { refunded: true, amount_refunded: 10900 } } } } });
    await settleReferralRewards(fakeAdmin(rows, users), stripe, undefined, NOW);
    expect(rows.map(r => r.status)).toEqual(["rewarded", "void", "pending"]);
    expect(stripe.updates).toEqual([]);
  });

  it("stops at 3 prizes in 3 months", async () => {
    const granted = (id: string) => ({ id, referrer_user_id: "referrer", status: "used", rewarded_at: iso(NOW - 20 * DAY) });
    const rows = [granted("a"), granted("b"), granted("c"), pending("fourth")];
    await settleReferralRewards(fakeAdmin(rows, users), fakeStripe({}), undefined, NOW);
    expect(rows[3].status).toBe("capped");
  });

  it("puts R$ 30 on the Premium subscription only, never on another subscription", async () => {
    const rows = [{ id: "r1", referrer_user_id: "referrer", status: "rewarded", reward_cents: 3000, rewarded_at: iso(NOW - DAY) }];
    const stripe = fakeStripe({ subs: [sub("sub_pro", "prod_PRO"), sub("sub_premium", PREMIUM_QUARTERLY_PRODUCT_ID)] });
    await settleReferralRewards(fakeAdmin(rows, users), stripe, "referrer", NOW);
    expect(stripe.updates).toEqual([{ id: "sub_premium", params: { discounts: [{ coupon: "coupon_1" }] } }]);
    expect(rows[0]).toMatchObject({ status: "applied", applied_subscription_id: "sub_premium" });
  });

  it("keeps the prize available when the referrer only has a non-Premium subscription", async () => {
    const rows = [{ id: "r1", referrer_user_id: "referrer", status: "rewarded", reward_cents: 3000, rewarded_at: iso(NOW - DAY) }];
    const stripe = fakeStripe({ subs: [sub("sub_pro", "prod_PRO")] });
    await settleReferralRewards(fakeAdmin(rows, users), stripe, "referrer", NOW);
    expect(stripe.updates).toEqual([]);
    expect(rows[0].status).toBe("rewarded");
  });

  it("marks the prize used after the renewal and returns it if the subscription ended first", async () => {
    const applied = (id: string, subId: string) => ({ id, referrer_user_id: "referrer", status: "applied", applied_at: iso(NOW - 30 * DAY), applied_subscription_id: subId, reward_cents: 3000 });
    const rows = [applied("renewed", "sub_ok"), applied("ended", "sub_gone")];
    const stripe = fakeStripe({ subs: [sub("sub_ok", PREMIUM_QUARTERLY_PRODUCT_ID, { discounts: ["di_1"] }), sub("sub_gone", PREMIUM_QUARTERLY_PRODUCT_ID, { status: "canceled" })] });
    stripe.subscriptions.list = async () => ({ data: [] });
    await settleReferralRewards(fakeAdmin(rows, users), stripe, "referrer", NOW);
    expect(rows[0].status).toBe("used");
    expect(rows[1]).toMatchObject({ status: "rewarded", applied_subscription_id: null });
  });
});
