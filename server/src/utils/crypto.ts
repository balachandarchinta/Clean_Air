import crypto from 'node:crypto';
import { config } from '../config.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates a cryptographically strong, human-readable voucher code
 * using Node's crypto.randomBytes (no Math.random).
 */
export function generateVoucherCode(prefix = 'CAIR'): string {
  const bytes = crypto.randomBytes(12);
  let raw = '';
  for (let i = 0; i < bytes.length; i += 1) {
    const byte = bytes[i] ?? 0;
    raw += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  }
  return `${prefix}-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
}

export interface SsoPayload {
  sub: string;
  pts: number;
  iat: number;
  exp: number;
  nonce: string;
}

/**
 * Signs an SSO handoff token using HMAC-SHA256 for rewards.cleanair-action.org.
 */
export function signSsoToken(
  clientId: string,
  balancePts: number,
  secret: string = config.ssoHmacSecret
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const payload: SsoPayload = {
    sub: clientId,
    pts: balancePts,
    iat: nowSec,
    exp: nowSec + 900, // 15-minute validity window
    nonce: crypto.randomBytes(6).toString('hex'),
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto.createHmac('sha256', secret).update(encodedPayload).digest('base64url');

  return `${encodedPayload}.${signature}`;
}

const VALID_SUB_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;
const VALID_NONCE_REGEX = /^[a-f0-9]{12,64}$/i;

function isValidSsoPayload(value: unknown): value is SsoPayload {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  const sub = obj.sub;
  const pts = obj.pts;
  const iat = obj.iat;
  const exp = obj.exp;
  const nonce = obj.nonce;

  return (
    typeof sub === 'string' &&
    VALID_SUB_REGEX.test(sub) &&
    typeof pts === 'number' &&
    Number.isFinite(pts) &&
    Number.isInteger(pts) &&
    pts >= 0 &&
    typeof iat === 'number' &&
    Number.isFinite(iat) &&
    iat > 0 &&
    typeof exp === 'number' &&
    Number.isFinite(exp) &&
    exp > iat &&
    typeof nonce === 'string' &&
    VALID_NONCE_REGEX.test(nonce)
  );
}

/**
 * Verifies an HMAC-SHA256 signed SSO token in constant time and validates
 * the decoded payload structure and expiration at runtime.
 */
export function verifySsoToken(
  token: string,
  secret: string = config.ssoHmacSecret
): { valid: boolean; payload?: SsoPayload } {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false };
  }
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return { valid: false };
  }

  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }

  try {
    const parsed: unknown = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    if (!isValidSsoPayload(parsed)) {
      return { valid: false };
    }
    const nowSec = Math.floor(Date.now() / 1000);
    if (parsed.exp < nowSec) {
      return { valid: false };
    }
    return { valid: true, payload: parsed };
  } catch {
    return { valid: false };
  }
}

export function buildSsoPortalUrl(balancePts: number, ssoToken: string): string {
  const params = new URLSearchParams({
    pts: String(balancePts),
    sso: ssoToken,
  });
  return `https://rewards.cleanair-action.org/redeem?${params.toString()}`;
}
