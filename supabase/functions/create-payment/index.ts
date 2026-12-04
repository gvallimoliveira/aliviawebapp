import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { safeOrigin } from "../_shared/caller-auth.ts";
import { checkoutPromotionOptions } from "../_shared/premiumCheckout.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { listOwnedCustomers } from "../_shared/stripeOwnership.ts";
import { REFERRAL_REWARD_CENTS, REFERRED_DISCOUNT_PERCENT, pickCheckoutDiscount, settleReferralRewards, validReferralCode } from "../_shared/referralRewards.ts";
import { PREMIUM_QUARTERLY_PRICE_ID, PREMIUM_SINGLE_PRICE_ID, premiumPaymentType, type PremiumPaymentType } from "../_shared/premiumPlans.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? ""
  );

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("User not authenticated");
    const token = authHeader.replace("Bearer ", "");
    const { data } = await supabaseClient.auth.getUser(token);
    const user = data.user;
    if (!user?.email) throw new Error("User not authenticated");

    let referralCode: string | null = null;
    let paymentType: PremiumPaymentType = "quarterly";
    let exitIntentDiscount = false;
    let basicUpgradeData: any = null;
    let couponCode = "";
    try {
      const body = await req.json();
      referralCode = body?.referral_code || null;
      paymentType = premiumPaymentType(body?.payment_type);
      if (body?.exit_intent_discount === true) exitIntentDiscount = true;
      if (body?.basic_upgrade_data) basicUpgradeData = body.basic_upgrade_data;
      if (typeof body?.coupon === "string") couponCode = body.coupon.trim().toUpperCase();
    } catch {
      // No body or invalid JSON
    }

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    let promotionId: string | undefined;
    if (couponCode) {
      if (couponCode.length > 100) throw new Error("Cupom inválido.");
      const codes = await stripe.promotionCodes.list({ code: couponCode, active: true, limit: 1 });
      if (!codes.data[0]) throw new Error("Cupom inválido ou expirado.");
      promotionId = codes.data[0].id;
    }

    const customers = await listOwnedCustomers(stripe, user);
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    const origin = safeOrigin(req.headers.get("origin"));

    // Indique e Ganhe: a typed code only counts when it is someone else's and this is a first purchase;
    // the buyer's own prize (R$ 30) is looked up after moving their rewards forward.
    const validCode = await validReferralCode(supabaseAdmin, user.id, referralCode);
    try { await settleReferralRewards(supabaseAdmin, stripe, user.id); } catch (e) { console.log(`[create-payment] referral settle failed: ${e}`); }
    const { data: availableReward } = await supabaseAdmin
      .from("referral_rewards")
      .select("id, reward_cents")
      .eq("referrer_user_id", user.id)
      .eq("status", "rewarded")
      .order("rewarded_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    const discountKind = pickCheckoutDiscount({
      promotion: !!promotionId,
      exitIntent: exitIntentDiscount,
      paymentType,
      referredValid: !!validCode,
      rewardAvailable: !!availableReward,
    });

    // Choose price and mode based on payment type
    // Single purchase or the quarterly subscription (charged every 3 months)
    const priceId = paymentType === "single" ? PREMIUM_SINGLE_PRICE_ID : PREMIUM_QUARTERLY_PRICE_ID;

    const sessionMode = paymentType === "single" ? "payment" : "subscription";

    // Save basic upgrade data to DB if provided (for boleto persistence)
    let pendingAssessmentId: string | null = null;
    if (basicUpgradeData) {
      const { data: pendingAssessment, error: pendingError } = await supabaseAdmin
        .from("assessments")
        .insert({
          user_id: user.id,
          type: "premium",
          status: "in_progress",
          payment_status: "awaiting_payment",
          pending_upgrade_data: basicUpgradeData,
          anamnesis_data: basicUpgradeData.anamnesisData || {},
          pain_regions: basicUpgradeData.painRegions || [],
          pain_score: basicUpgradeData.painScore ?? null,
          patient_name: basicUpgradeData.capturedName || null,
          patient_email: basicUpgradeData.capturedEmail || null,
        })
        .select("id")
        .single();
      if (!pendingError && pendingAssessment) {
        pendingAssessmentId = pendingAssessment.id;
        console.log(`[create-payment] Created pending assessment: ${pendingAssessmentId}`);
      }
    }

    const sessionParams: any = {
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      payment_method_types: sessionMode === "subscription" ? ["card"] : ["card", "boleto"],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: sessionMode,
      success_url: `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/assessment/premium`,
      metadata: {
        user_id: user.id,
        payment_type: paymentType,
        ...(pendingAssessmentId ? { pending_assessment_id: pendingAssessmentId } : {}),
        // Pass referral_code in metadata for webhook processing AFTER payment confirmation
        ...(validCode ? { referral_code: validCode } : {}),
        // The prize is consumed by the webhook only when this payment is confirmed.
        ...(discountKind === "referrer_reward" && availableReward ? { referral_reward_id: availableReward.id } : {}),
      },
      // Stamp the subscription itself so it stays tied to this account id.
      ...(sessionMode === "subscription"
        ? { subscription_data: { metadata: { user_id: user.id, payment_type: paymentType } } }
        : {}),
    };

    // One discount per checkout, never stacked (order in pickCheckoutDiscount).
    if (discountKind === "promotion") {
      sessionParams.discounts = [{ promotion_code: promotionId }];
    } else if (discountKind === "exit_intent") {
      const exitCoupon = await stripe.coupons.create({
        percent_off: 10,
        duration: "once",
        max_redemptions: 1,
        name: `Exit Intent 10% - ${Date.now()}`,
      });
      sessionParams.discounts = [{ coupon: exitCoupon.id }];
    } else if (discountKind === "referred") {
      // Referred friend: 10% on the first payment, single or the first quarter.
      const referredCoupon = await stripe.coupons.create({
        percent_off: REFERRED_DISCOUNT_PERCENT,
        duration: "once",
        max_redemptions: 1,
        name: `Indicado ${REFERRED_DISCOUNT_PERCENT}% - ${Date.now()}`,
      });
      sessionParams.discounts = [{ coupon: referredCoupon.id }];
    } else if (discountKind === "referrer_reward" && availableReward) {
      const rewardCoupon = await stripe.coupons.create({
        amount_off: availableReward.reward_cents ?? REFERRAL_REWARD_CENTS,
        currency: "brl",
        duration: "once",
        max_redemptions: 1,
        name: "Indique e Ganhe",
        metadata: { referral_reward_id: availableReward.id },
      });
      sessionParams.discounts = [{ coupon: rewardCoupon.id }];
    }

    Object.assign(sessionParams, checkoutPromotionOptions(sessionParams.discounts));
    const session = await stripe.checkout.sessions.create(sessionParams);

    return new Response(JSON.stringify({ url: session.url }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: msg }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
