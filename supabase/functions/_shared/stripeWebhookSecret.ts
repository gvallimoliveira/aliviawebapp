/** Stripe endpoint signing secrets are "whsec_" followed by a long random string. */
export function isStripeSigningSecret(value: string | null | undefined): boolean {
  return typeof value === "string" && /^whsec_[A-Za-z0-9]{24,}$/.test(value.trim()) && value === value.trim();
}
