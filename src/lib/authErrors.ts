// Sign-up refused because the e-mail already belongs to an account. Detected by the provider's error code,
// with the message as fallback for older responses; every other failure stays a normal error.
export function isExistingAccountError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  if (code === 'user_already_exists' || code === 'email_exists') return true;
  return typeof message === 'string' && /already (been )?registered/i.test(message);
}
