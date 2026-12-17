import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { authErrorMessage } from '@/features/auth/authErrors';
import { loginSchema, registerSchema } from '@/features/auth/schemas';

describe('features/auth/authErrors', () => {
  it('maps network, login 401, register 409, server message, and fallback errors', () => {
    assert.match(authErrorMessage({ status: 'NETWORK', message: 'timeout' }, 'login'), /Cannot reach the server/);
    assert.match(authErrorMessage({ status: 401, message: 'Unauthorized' }, 'login'), /Email or password is incorrect/);
    assert.match(authErrorMessage({ status: 409, message: 'Conflict' }, 'register'), /Email already registered/);
    assert.equal(authErrorMessage({ status: 400, message: 'Custom detail' }, 'other'), 'Custom detail');
    assert.equal(authErrorMessage(undefined), 'Something went wrong. Please try again.');
  });
});

describe('features/auth/schemas', () => {
  it('validates loginSchema', () => {
    const ok = loginSchema.safeParse({ email: '  alice@example.com  ', password: 'secret' });
    assert.equal(ok.success, true);
    if (ok.success) assert.equal(ok.data.email, 'alice@example.com');

    assert.equal(loginSchema.safeParse({ email: 'bad-email', password: 'secret' }).success, false);
    assert.equal(loginSchema.safeParse({ email: 'alice@example.com', password: '' }).success, false);
  });

  it('validates registerSchema phone format, password strength, and confirmation', () => {
    const valid = {
      name: 'Alice Perera',
      email: 'alice@example.com',
      phone: '771234567',
      password: 'Str0ngPassword!',
      confirmPassword: 'Str0ngPassword!',
    };
    assert.equal(registerSchema.safeParse(valid).success, true);
    assert.equal(registerSchema.safeParse({ ...valid, phone: '' }).success, true);
    // Rejects leading 0 or wrong length
    assert.equal(registerSchema.safeParse({ ...valid, phone: '0771234567' }).success, false);
    assert.equal(registerSchema.safeParse({ ...valid, phone: '7712345' }).success, false);
    // Rejects weak passwords
    assert.equal(registerSchema.safeParse({ ...valid, password: 'weak', confirmPassword: 'weak' }).success, false);
    assert.equal(
      registerSchema.safeParse({ ...valid, password: 'NoNumber!', confirmPassword: 'NoNumber!' }).success,
      false,
    );
    // Rejects mismatched confirmation
    assert.equal(registerSchema.safeParse({ ...valid, confirmPassword: 'OtherPassword1!' }).success, false);
  });
});
