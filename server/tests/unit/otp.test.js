import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateOtpCode, hashOtp, maskEmail, safeEqualHex } from '../../src/infra/otp.js';
import { generateOpaqueToken, hashToken, refreshCookieOptions } from '../../src/infra/tokens.js';

describe('OTP helpers', () => {
  it('generates a 6-digit numeric code', () => {
    for (let i = 0; i < 25; i += 1) {
      assert.match(generateOtpCode(), /^\d{6}$/);
    }
  });

  it('hashes codes deterministically per email and purpose', () => {
    const a = hashOtp('aarav@example.com', 'LOGIN', '123456');
    const b = hashOtp('AARAV@example.com', 'LOGIN', '123456');
    assert.equal(a, b);
    assert.match(a, /^[a-f0-9]{64}$/);

    assert.notEqual(a, hashOtp('aarav@example.com', 'REGISTER', '123456'));
    assert.notEqual(a, hashOtp('aarav@example.com', 'LOGIN', '654321'));
    assert.notEqual(a, hashOtp('sita@example.com', 'LOGIN', '123456'));
  });

  it('compares hashes safely', () => {
    const a = hashOtp('aarav@example.com', 'LOGIN', '123456');
    const b = hashOtp('aarav@example.com', 'LOGIN', '123456');
    const c = hashOtp('aarav@example.com', 'LOGIN', '111111');
    assert.equal(safeEqualHex(a, b), true);
    assert.equal(safeEqualHex(a, c), false);
    assert.equal(safeEqualHex(a, 'abcd'), false);
  });

  it('masks email addresses for display', () => {
    assert.equal(maskEmail('aarav@example.com'), 'aa***@example.com');
    assert.equal(maskEmail('a@example.com'), 'a**@example.com');
    assert.equal(maskEmail('not-an-email'), 'not-an-email');
  });
});

describe('session token helpers', () => {
  it('generates opaque refresh tokens and stores only their hash', () => {
    const token = generateOpaqueToken();
    assert.match(token, /^[a-f0-9]{96}$/);
    assert.notEqual(token, generateOpaqueToken());
    const hash = hashToken(token);
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.notEqual(hash, token);
    assert.equal(hashToken(token), hash);
  });

  it('uses an HttpOnly, SameSite=Lax cookie scoped to the auth endpoints', () => {
    const options = refreshCookieOptions();
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, 'lax');
    assert.equal(options.path, '/api/v1/auth');
    assert.equal(options.secure, false); // test env is not production
    assert.ok(options.maxAge > 0);
  });
});
