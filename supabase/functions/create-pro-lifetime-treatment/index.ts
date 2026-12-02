import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { safeOrigin } from "../_shared/caller-auth.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
import { listOwnedCustomers } from "../_shared/stripeOwnership.ts";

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
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
  );

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "User not authenticated" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 401,
      });
    }
    const token = authHeader.replace("Bearer ", "");
    const { data: userData } = await supabaseClient.auth.getUser(token);
    const user = userData.user;
    if (!user?.email) throw new Error("User not authenticated");

    // Verify user is a professional
    const { data: professional } = await supabaseClient
      .from("professionals")
      .select("id, lifetime_treatment, created_at")
      .eq("user_id", user.id)
      .single();

    if (!professional) throw new Error("Not a registered professional");
    if (professional.lifetime_treatment) throw new Error("Already has lifetime treatment");

    // Check if within first month for urgency pricing
    const createdAt = new Date(professional.created_at);
    const now = new Date();
    const daysSinceCreation = (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24);
    const isFirstMonth = daysSinceCreation <= 30;

    const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
      apiVersion: "2025-08-27.basil",
    });

    const customers = await listOwnedCustomers(stripe, user);
    let customerId;
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    }

    const origin = safeOrigin(req.headers.get("origin"));

    // Use the lifetime treatment price (R$149,90)
    // If not first month, we could use a different price at R$249,90
    // For now, the Stripe price is R$149,90 — if not first month, create a dynamic price
    // R$149,90 for first 30 days, R$249,90 after
    const priceId = isFirstMonth
      ? "price_1TBkbu2HgVhVBE8ULWxK4UgT"   // R$149,90 promotional
      : "price_1THGqF2HgVhVBE8UHvOgbazm";  // R$249,90 regular

    const session = await stripe.checkout.sessions.create({
      customer: customerId,
      customer_email: customerId ? undefined : user.email,
      payment_method_types: ["card", "boleto"],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      mode: "payment",
      success_url: `${origin}/payment-success?session_id={CHECKOUT_SESSION_ID}&type=pro_lifetime_treatment`,
      cancel_url: `${origin}/dashboard?tab=professional`,
      metadata: {
        user_id: user.id,
        type: "pro_lifetime_treatment",
        professional_id: professional.id,
      },
    });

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
