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
  const signature = crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url');

  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 signed SSO token in constant time.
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
    const decoded = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as SsoPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof decoded.exp !== 'number' || decoded.exp < nowSec) {
      return { valid: false };
    }
    return { valid: true, payload: decoded };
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
