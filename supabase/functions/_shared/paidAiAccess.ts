// Server-side entitlement for the paid AI deliverables (detailed clinical
// hypothesis and treatment plan). Being signed in is not enough: the caller
// needs a paid or granted plan, or the assessment itself must be covered.
//
// - Signed-in callers: professional / clinic / partner / academic / admin tier,
//   or an assessment covered by a professional or clinic, or Premium (granted,
//   single purchase or active subscription on a payment record tied to the
//   account id).
// - Patients without login on an assessment link: only assessments that belong
//   to a professional or clinic, with a fixed number of generations per link.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { listOwnedCustomers } from "./stripeOwnership.ts";
import { userCanAccessAssessment } from "./caller-auth.ts";
import { isPremiumSubscription } from "./premiumPlans.ts";

const PAID_TIERS = new Set(["unlimited", "clinic_small", "clinic_medium", "clinic_large", "partner", "academic_monthly", "pro_monthly"]);
const COVERED_STATUS = new Set(["paid", "treatment_paid", "covered"]);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Generations allowed per assessment for a patient without login. */
export const ANON_GENERATIONS_PER_ASSESSMENT = 6;

type Gate = { userId: string | null; anonAssessment: boolean };

/** True when a patient without login already used every generation of this assessment. */
// deno-lint-ignore no-explicit-any
export async function anonGenerationsUsedUp(admin: any, functionName: string, assessmentId: string): Promise<boolean> {
  const { count, error } = await admin.from("ai_credit_usage")
    .select("id", { count: "exact", head: true })
    .eq("function_name", functionName)
    .eq("metadata->>assessment_id", assessmentId);
  if (error) throw error;
  return (count ?? 0) >= ANON_GENERATIONS_PER_ASSESSMENT;
}

const deny = (cors: Record<string, string>, status: number, error: string, message: string) =>
  new Response(JSON.stringify({ error, message }), { status, headers: { ...cors, "Content-Type": "application/json" } });

export async function paidAiDenied(
  req: Request,
  cors: Record<string, string>,
  gate: Gate,
  assessmentId: unknown,
  functionName: string,
): Promise<Response | null> {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const id = typeof assessmentId === "string" && UUID_RE.test(assessmentId) ? assessmentId : null;
  const notEntitled = () => deny(cors, 402, "premium_required", "Este recurso faz parte de um plano pago.");

  try {
    if (gate.anonAssessment || !gate.userId) {
      if (!id) return notEntitled();
      const { data: row, error } = await admin.from("assessments")
        .select("professional_id, clinic_id").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!row || (!row.professional_id && !row.clinic_id)) return notEntitled();
      if (await anonGenerationsUsedUp(admin, functionName, id)) {
        return deny(cors, 429, "ai_rate_limit", "Limite de gerações desta avaliação atingido.");
      }
      return null;
    }

    const userId = gate.userId;
    const { data: tier } = await admin.rpc("get_user_ai_tier", { _user_id: userId });
    if (typeof tier === "string" && PAID_TIERS.has(tier)) return null;

    const { data: pro } = await admin.from("professionals")
      .select("subscription_grace_until, pro_access_expires_at").eq("user_id", userId).maybeSingle();
    const future = (v: unknown) => typeof v === "string" && new Date(v).getTime() > Date.now();
    if (pro && (future(pro.subscription_grace_until) || future(pro.pro_access_expires_at))) return null;

    if (id && await userCanAccessAssessment(req, id)) {
      const { data: row } = await admin.from("assessments")
        .select("professional_id, clinic_id, payment_status").eq("id", id).maybeSingle();
      if (row && (row.professional_id || row.clinic_id || COVERED_STATUS.has(String(row.payment_status)))) return null;
    }

    const { data: paid } = await admin.from("assessments").select("id")
      .eq("user_id", userId).eq("type", "premium").eq("payment_status", "paid").limit(1).maybeSingle();
    if (paid) return null;

    const { data: account } = await admin.auth.admin.getUserById(userId);
    const user = account?.user;
    const email = (user?.email || "").toLowerCase().trim();
    {
      // Granted Premium follows the bound account, never an email match.
      const { data: granted } = await admin.from("granted_premium_users").select("id").eq("user_id", userId).limit(1).maybeSingle();
      if (granted) return null;
    }

    const stripeKey = Deno.env.get("STRIPE_SECRET_KEY");
    if (stripeKey && user) {
      const stripe = new Stripe(stripeKey, { apiVersion: "2025-08-27.basil" });
      const customers = await listOwnedCustomers(stripe, user);
      for (const c of customers.data) {
        const subs = await stripe.subscriptions.list({ customer: c.id, status: "active", limit: 10 });
        // deno-lint-ignore no-explicit-any
        if (subs.data.some((s: any) => isPremiumSubscription(s))) return null;
      }
    }
    return notEntitled();
  } catch (e) {
    // A failed lookup must not lock paying users out: only a completed check denies.
    console.error(`[paid-ai-access] ${functionName} check failed:`, e instanceof Error ? e.message : String(e));
    return null;
  }
}
