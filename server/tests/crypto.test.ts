import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { generateVoucherCode, signSsoToken, verifySsoToken } from '../src/utils/crypto.js';

const TEST_SECRET = 'unit-test-hmac-secret-0123456789abcdef';

function forgeSignedToken(payload: unknown, secret = TEST_SECRET): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

describe('SSO Token & Cryptographic Helpers', () => {
  it('signs and verifies valid SSO tokens with intact payload fields including zero-point boundary', () => {
    const token = signSsoToken('household_01', 370, TEST_SECRET);
    const result = verifySsoToken(token, TEST_SECRET);

    expect(result.valid).toBe(true);
    expect(result.payload?.sub).toBe('household_01');
    expect(result.payload?.pts).toBe(370);
    expect(result.payload?.exp).toBeGreaterThan(result.payload?.iat ?? 0);

    const zeroPtsToken = signSsoToken('household_zero', 0, TEST_SECRET);
    const zeroResult = verifySsoToken(zeroPtsToken, TEST_SECRET);
    expect(zeroResult.valid).toBe(true);
    expect(zeroResult.payload?.pts).toBe(0);
  });

  it('rejects tampered signatures, wrong secrets, and malformed token formats', () => {
    const token = signSsoToken('household_01', 340, TEST_SECRET);

    expect(verifySsoToken(`${token}tamper`, TEST_SECRET).valid).toBe(false);
    expect(verifySsoToken(token, 'wrong-secret').valid).toBe(false);
    expect(verifySsoToken('no-dot-token', TEST_SECRET).valid).toBe(false);
    expect(verifySsoToken('.', TEST_SECRET).valid).toBe(false);
  });

  it('rejects expired tokens and tokens with exp <= iat', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const expired = forgeSignedToken({
      sub: 'household_01',
      pts: 340,
      iat: nowSec - 1200,
      exp: nowSec - 60,
      nonce: 'a1b2c3d4e5f6',
    });
    const inverted = forgeSignedToken({
      sub: 'household_01',
      pts: 340,
      iat: nowSec + 600,
      exp: nowSec + 300,
      nonce: 'a1b2c3d4e5f6',
    });

    expect(verifySsoToken(expired, TEST_SECRET).valid).toBe(false);
    expect(verifySsoToken(inverted, TEST_SECRET).valid).toBe(false);
  });

  it('rejects properly signed tokens with missing, malformed, or invalid payload field types', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const validBase = {
      sub: 'household_01',
      pts: 340,
      iat: nowSec,
      exp: nowSec + 900,
      nonce: 'a1b2c3d4e5f6',
    };

    const invalidPayloads: unknown[] = [
      null,
      ['not', 'an', 'object'],
      { ...validBase, sub: 'x' }, // too short
      { ...validBase, sub: 'bad<script>' }, // invalid chars
      { ...validBase, pts: -10 }, // negative points
      { ...validBase, pts: '340' }, // string instead of number
      { ...validBase, pts: 12.5 }, // non-integer points
      { ...validBase, iat: 0 }, // non-positive iat
      { ...validBase, nonce: 'short' }, // invalid nonce
      { sub: 'household_01', exp: nowSec + 900 }, // missing pts, iat, nonce
    ];

    for (const bad of invalidPayloads) {
      const token = forgeSignedToken(bad);
      expect(verifySsoToken(token, TEST_SECRET).valid).toBe(false);
    }

    // Signed non-JSON payload
    const nonJsonEncoded = Buffer.from('not-json', 'utf8').toString('base64url');
    const nonJsonSig = crypto
      .createHmac('sha256', TEST_SECRET)
      .update(nonJsonEncoded)
      .digest('base64url');
    expect(verifySsoToken(`${nonJsonEncoded}.${nonJsonSig}`, TEST_SECRET).valid).toBe(false);
  });

  it('generates formatted cryptographic voucher codes', () => {
    const code = generateVoucherCode('CAIR');
    expect(code).toMatch(/^CAIR-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});
