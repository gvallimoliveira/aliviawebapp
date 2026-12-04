import { WITHDRAWAL_DAYS } from "./cancellationPolicy.ts";
import { isPremiumSubscription, subscriptionPeriod } from "./premiumPlans.ts";
import { listOwnedCustomers } from "./stripeOwnership.ts";

// Patient "Indique e Ganhe". One source for checkout, webhook, access check and the daily job.
// Reward life: pending (friend paid) -> rewarded (7 days passed, purchase kept, under the cap)
//   -> used (referrer's own payment confirmed). A subscriber's reward goes rewarded -> applied
//   (discount set on the Premium subscription) -> used (the renewal happened).
// A refunded friend purchase ends as "void"; a reward above the cap ends as "capped".

/** Fixed prize for the referrer, in cents (BRL). */
export const REFERRAL_REWARD_CENTS = 3000;
/** Discount for the referred friend on the first payment, single or quarterly. */
export const REFERRED_DISCOUNT_PERCENT = 10;
/** At most this many prizes per referrer inside the cap window. */
export const REFERRAL_CAP = 3;
export const REFERRAL_CAP_DAYS = 90;

const DAY_MS = 86_400_000;

/** A prize only becomes available after the friend's refund window has closed. */
export const rewardEligibleAt = (paidAtMs: number): string => new Date(paidAtMs + WITHDRAWAL_DAYS * DAY_MS).toISOString();

export const rewardIsDue = (eligibleAt: string | null | undefined, nowMs: number = Date.now()): boolean => {
  const at = eligibleAt ? Date.parse(eligibleAt) : NaN;
  return Number.isFinite(at) && nowMs >= at;
};

/** True while the referrer may still receive a prize: fewer than REFERRAL_CAP granted in the last REFERRAL_CAP_DAYS. */
export const underReferralCap = (grantedAt: Array<string | null | undefined>, nowMs: number = Date.now()): boolean => {
  const from = nowMs - REFERRAL_CAP_DAYS * DAY_MS;
  return grantedAt.filter((d) => d && Date.parse(d) >= from).length < REFERRAL_CAP;
};

export type CheckoutDiscount = "promotion" | "exit_intent" | "referred" | "referrer_reward" | null;

/** One discount per checkout, never stacked: typed coupon > exit intent (single only) > referred friend > referrer prize. */
export function pickCheckoutDiscount(o: {
  promotion: boolean;
  exitIntent: boolean;
  paymentType: "single" | "quarterly";
  referredValid: boolean;
  rewardAvailable: boolean;
}): CheckoutDiscount {
  if (o.promotion) return "promotion";
  if (o.exitIntent && o.paymentType === "single") return "exit_intent";
  if (o.referredValid) return "referred";
  if (o.rewardAvailable) return "referrer_reward";
  return null;
}

// deno-lint-ignore no-explicit-any
type Any = any;

/** A referral code counts only for someone else's code, on a first paid Premium, once per person. */
export async function validReferralCode(admin: Any, userId: string, code: string | null | undefined): Promise<string | null> {
  const clean = typeof code === "string" ? code.trim().slice(0, 40) : "";
  if (!clean) return null;
  const { data: owner } = await admin.from("referral_codes").select("user_id, code").eq("code", clean).maybeSingle();
  if (!owner || owner.user_id === userId) return null;
  const { count: referred } = await admin.from("referral_rewards").select("id", { count: "exact", head: true }).eq("referred_user_id", userId);
  if ((referred ?? 0) > 0) return null;
  const { count: paid } = await admin.from("assessments").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("type", "premium").eq("payment_status", "paid");
  if ((paid ?? 0) > 0) return null;
  return owner.code;
}

/** Whether the friend's purchase is still kept. null = could not be checked now (try again later). */
async function purchaseStands(stripe: Any, sessionId: string | null): Promise<boolean | null> {
  if (!sessionId) return true;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["payment_intent.latest_charge", "subscription"] });
    if (session.mode === "subscription") {
      const status = session.subscription?.status;
      return status === "active" || status === "past_due";
    }
    const charge = session.payment_intent?.latest_charge;
    if (!charge || typeof charge === "string") return session.payment_status === "paid";
    return !charge.refunded && !(charge.amount_refunded > 0);
  } catch (_) {
    return null;
  }
}

/** The referrer's own active patient Premium subscription, found only through owned customers (never by e-mail alone). */
async function premiumSubscriptionOf(admin: Any, stripe: Any, userId: string): Promise<Any | null> {
  const { data } = await admin.auth.admin.getUserById(userId);
  const user = data?.user;
  if (!user?.email) return null;
  const customers = await listOwnedCustomers(stripe, user);
  for (const customer of customers.data) {
    const subs = await stripe.subscriptions.list({ customer: customer.id, status: "active", limit: 10 });
    const premium = subs.data.find((s: Any) => isPremiumSubscription(s));
    if (premium) return premium;
  }
  return null;
}

const hasDiscount = (sub: Any): boolean => (Array.isArray(sub.discounts) && sub.discounts.length > 0) || !!sub.discount;

export type SettleResult = { rewarded: string[]; voided: number; capped: number; applied: number; used: number; errors: string[] };

/**
 * Moves referral rewards forward. Safe to run often: every write is guarded by the status it expects.
 * With `referrerUserId` only that person's rewards are touched (access check, checkout); without it, all (daily job).
 */
export async function settleReferralRewards(admin: Any, stripe: Any, referrerUserId?: string, nowMs: number = Date.now()): Promise<SettleResult> {
  const result: SettleResult = { rewarded: [], voided: 0, capped: 0, applied: 0, used: 0, errors: [] };
  const nowIso = new Date(nowMs).toISOString();
  const scoped = (q: Any) => (referrerUserId ? q.eq("referrer_user_id", referrerUserId) : q);

  // 1. Friend's purchase survived the refund window -> the prize is born (or voided / capped).
  const { data: pending } = await scoped(admin.from("referral_rewards").select("id, referrer_user_id, source_session_id")
    .eq("status", "pending").lte("eligible_at", nowIso)).order("created_at", { ascending: true }).limit(200);
  for (const row of pending ?? []) {
    try {
      const stands = await purchaseStands(stripe, row.source_session_id);
      if (stands === null) continue;
      if (!stands) {
        await admin.from("referral_rewards").update({ status: "void" }).eq("id", row.id).eq("status", "pending");
        result.voided++;
        continue;
      }
      const { data: granted } = await admin.from("referral_rewards").select("rewarded_at")
        .eq("referrer_user_id", row.referrer_user_id).in("status", ["rewarded", "applied", "used"]);
      const ok = underReferralCap((granted ?? []).map((g: Any) => g.rewarded_at), nowMs);
      await admin.from("referral_rewards").update(ok ? { status: "rewarded", rewarded_at: nowIso } : { status: "capped" })
        .eq("id", row.id).eq("status", "pending");
      if (ok) result.rewarded.push(row.referrer_user_id); else result.capped++;
    } catch (e) {
      result.errors.push(`pending ${row.id}: ${e}`);
    }
  }

  // 2. Prize already set on a subscription: used once the renewal happened; returned if the subscription ended first.
  const { data: applied } = await scoped(admin.from("referral_rewards").select("id, applied_at, applied_subscription_id").eq("status", "applied")).limit(200);
  for (const row of applied ?? []) {
    try {
      const sub = await stripe.subscriptions.retrieve(row.applied_subscription_id);
      const periodStart = subscriptionPeriod(sub).start;
      if (periodStart && row.applied_at && Date.parse(periodStart) > Date.parse(row.applied_at) && (sub.status === "active" || sub.status === "past_due")) {
        await admin.from("referral_rewards").update({ status: "used", used_at: nowIso }).eq("id", row.id).eq("status", "applied");
        result.used++;
      } else if (sub.status !== "active" && sub.status !== "past_due") {
        await admin.from("referral_rewards").update({ status: "rewarded", applied_at: null, applied_subscription_id: null, stripe_coupon_id: null })
          .eq("id", row.id).eq("status", "applied");
      }
    } catch (e) {
      result.errors.push(`applied ${row.id}: ${e}`);
    }
  }

  // 3. Available prize + active Premium subscription -> discount on the next renewal of that subscription only.
  const { data: ready } = await scoped(admin.from("referral_rewards").select("id, referrer_user_id, reward_cents").eq("status", "rewarded"))
    .order("rewarded_at", { ascending: true }).limit(200);
  const handled = new Set<string>();
  for (const row of ready ?? []) {
    if (handled.has(row.referrer_user_id)) continue; // one prize per renewal
    handled.add(row.referrer_user_id);
    try {
      const { count: already } = await admin.from("referral_rewards").select("id", { count: "exact", head: true })
        .eq("referrer_user_id", row.referrer_user_id).eq("status", "applied");
      if ((already ?? 0) > 0) continue;
      const sub = await premiumSubscriptionOf(admin, stripe, row.referrer_user_id);
      if (!sub || sub.cancel_at_period_end || hasDiscount(sub)) continue;
      const { data: claimed } = await admin.from("referral_rewards")
        .update({ status: "applied", applied_at: nowIso, applied_subscription_id: sub.id })
        .eq("id", row.id).eq("status", "rewarded").select("id");
      if (!claimed?.length) continue;
      try {
        const coupon = await stripe.coupons.create({
          amount_off: row.reward_cents ?? REFERRAL_REWARD_CENTS, currency: "brl", duration: "once", max_redemptions: 1,
          name: "Indique e Ganhe", metadata: { referral_reward_id: row.id },
        });
        await stripe.subscriptions.update(sub.id, { discounts: [{ coupon: coupon.id }] });
        await admin.from("referral_rewards").update({ stripe_coupon_id: coupon.id }).eq("id", row.id);
        result.applied++;
      } catch (e) {
        await admin.from("referral_rewards").update({ status: "rewarded", applied_at: null, applied_subscription_id: null }).eq("id", row.id).eq("status", "applied");
        throw e;
      }
    } catch (e) {
      result.errors.push(`ready ${row.id}: ${e}`);
    }
  }
  return result;
}

/** What the referrer's screens show: the prize waiting, and whether it is already set on the next renewal. */
export async function availableReferralDiscount(admin: Any, userId: string): Promise<{ amount: number; on_renewal: boolean } | null> {
  const { data } = await admin.from("referral_rewards").select("status, reward_cents")
    .eq("referrer_user_id", userId).in("status", ["rewarded", "applied"]).order("rewarded_at", { ascending: true }).limit(5);
  const row = (data ?? []).find((r: Any) => r.status === "applied") ?? (data ?? [])[0];
  return row ? { amount: Math.round((row.reward_cents ?? REFERRAL_REWARD_CENTS) / 100), on_renewal: row.status === "applied" } : null;
}
