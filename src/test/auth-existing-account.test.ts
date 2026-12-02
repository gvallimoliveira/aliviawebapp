import { describe, expect, it } from 'vitest';
import { isExistingAccountError } from '@/lib/authErrors';

describe('sign-up with an e-mail that already has an account', () => {
  it('recognises the refusal by code and by message', () => {
    expect(isExistingAccountError({ code: 'user_already_exists', message: 'x' })).toBe(true);
    expect(isExistingAccountError({ code: 'email_exists' })).toBe(true);
    expect(isExistingAccountError({ message: 'User already registered' })).toBe(true);
    expect(isExistingAccountError(new Error('A user with this email address has already been registered'))).toBe(true);
  });
  it('leaves every other failure as a normal error', () => {
    expect(isExistingAccountError({ code: 'weak_password', message: 'Password should be at least 6 characters' })).toBe(false);
    expect(isExistingAccountError({ message: 'Invalid login credentials' })).toBe(false);
    expect(isExistingAccountError(null)).toBe(false);
    expect(isExistingAccountError('already registered')).toBe(false);
  });
});
