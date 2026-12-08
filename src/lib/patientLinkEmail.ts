import { supabase } from "@/integrations/supabase/client";

/**
 * Default proof that an account belongs to the registered patient: opening a link sent to the
 * account e-mail (same delivery as password recovery). Sign-up itself does not verify the e-mail.
 */
export const LINK_EMAIL_COOLDOWN_MS = 60_000;
const EMAIL_PROOF_METHODS = ["otp", "magiclink", "recovery"];
const sentKey = (userId: string) => `alivia:patient-link-email-sent:${userId}`;

export type LinkEmailResult = "sent" | "verified" | "none" | "rate_limited" | "error";

/** True when the session was opened from a link in the mailbox; the server re-checks it. */
export function sessionProvesEmail(accessToken?: string | null): boolean {
  try {
    const part = (accessToken || "").split(".")[1];
    if (!part) return false;
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/")));
    return Array.isArray(payload?.amr)
      && payload.amr.some((entry: { method?: string }) => EMAIL_PROOF_METHODS.includes(entry?.method || ""));
  } catch {
    return false;
  }
}

export function lastLinkEmailAt(userId: string): number {
  try { return Number(localStorage.getItem(sentKey(userId))) || 0; } catch { return 0; }
}

export const cooldownLeft = (lastAt: number, now: number) => Math.max(0, LINK_EMAIL_COOLDOWN_MS - (now - lastAt));

export async function sendPatientLinkEmail(userId: string, email: string): Promise<LinkEmailResult> {
  // deno-lint-ignore no-explicit-any
  const { data, error } = await (supabase.rpc as any)("request_patient_link_email");
  if (error) return "error";
  if (data !== "pending") return data === "verified" ? "verified" : "none";
  const { error: sendError } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/auth/callback` },
  });
  if (sendError) {
    const status = (sendError as { status?: number }).status;
    return status === 429 || /rate|seconds|too many/i.test(sendError.message || "") ? "rate_limited" : "error";
  }
  try { localStorage.setItem(sentKey(userId), String(Date.now())); } catch { /* private mode */ }
  return "sent";
}
