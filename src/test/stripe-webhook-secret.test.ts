import { describe, expect, it } from "vitest";
import { isStripeSigningSecret } from "../../supabase/functions/_shared/stripeWebhookSecret.ts";

describe("stripe webhook signing secret guard", () => {
  it("accepts a Stripe signing secret", () => {
    expect(isStripeSigningSecret("whsec_" + "a1B2".repeat(8))).toBe(true);
  });

  it("rejects short, unprefixed, padded or missing values", () => {
    expect(isStripeSigningSecret("abc123")).toBe(false);
    expect(isStripeSigningSecret("sk_live_" + "a".repeat(40))).toBe(false);
    expect(isStripeSigningSecret("whsec_short")).toBe(false);
    expect(isStripeSigningSecret(" whsec_" + "a".repeat(32))).toBe(false);
    expect(isStripeSigningSecret(undefined)).toBe(false);
  });
});
