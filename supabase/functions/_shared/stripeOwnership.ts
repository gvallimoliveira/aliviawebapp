// Which Stripe customers really belong to the signed-in account.
//
// Sign-up does not prove ownership of an e-mail address, so the address alone
// must never select a payment record. A customer found by e-mail is accepted
// only when it is tied to this account id:
//   1. metadata.user_id on the customer equals the account id; or
//   2. the customer was created after the account existed (it came from this
//      account's own checkout) and is not bound to someone else; or
//   3. one of its subscriptions was created by our checkout for this account.
// Accepted customers get metadata.user_id stamped so later checks are id-only.

// Structural types only: this module is also loaded by the app's test runner,
// which cannot resolve remote imports.
export type OwnedCustomer = { id: string; created: number; metadata?: Record<string, string> | null };
// deno-lint-ignore no-explicit-any
type StripeClient = any;

export type OwnerUser = { id: string; email?: string | null; created_at?: string | null };

const SKEW_MS = 5 * 60 * 1000;

async function bind(stripe: StripeClient, customer: OwnedCustomer, userId: string) {
  try {
    await stripe.customers.update(customer.id, { metadata: { ...(customer.metadata || {}), user_id: userId } });
  } catch (_) { /* binding is best-effort; ownership was already decided */ }
}

export async function ownsCustomer(stripe: StripeClient, user: OwnerUser, customer: OwnedCustomer): Promise<boolean> {
  const bound = customer.metadata?.user_id;
  if (bound) return bound === user.id;
  const accountMs = user.created_at ? Date.parse(user.created_at) : NaN;
  if (Number.isFinite(accountMs) && customer.created * 1000 >= accountMs - SKEW_MS) {
    await bind(stripe, customer, user.id);
    return true;
  }
  try {
    const subs = await stripe.subscriptions.list({ customer: customer.id, status: "all", limit: 20 });
    if (subs.data.some((s: { metadata?: Record<string, string> | null }) => s.metadata?.user_id === user.id || s.metadata?.payer_user_id === user.id)) {
      await bind(stripe, customer, user.id);
      return true;
    }
  } catch (_) { /* treated as not owned */ }
  return false;
}

/** Drop-in for stripe.customers.list({ email }) that keeps only owned customers. */
export async function listOwnedCustomers(
  stripe: StripeClient,
  user: OwnerUser,
  email?: string | null,
  limit = 10,
): Promise<{ data: OwnedCustomer[] }> {
  const lookup = (email ?? user.email ?? "").trim();
  if (!lookup || !user?.id) return { data: [] };
  const found = await stripe.customers.list({ email: lookup, limit });
  const data: OwnedCustomer[] = [];
  for (const c of found.data) {
    if (await ownsCustomer(stripe, user, c)) data.push(c);
  }
  return { data };
}
