import crypto from 'node:crypto';
import dotenv from 'dotenv';
import { resolve } from 'node:path';

// Load root .env if present (never exposed to client)
dotenv.config({ path: resolve(process.cwd(), '../.env') });
dotenv.config();

const DEFAULT_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
];

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const rawOrigins = process.env.CORS_ORIGINS;
const allowedOrigins = rawOrigins
  ? rawOrigins
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : DEFAULT_ORIGINS;

// Ephemeral random secret fallback when SSO_HMAC_SECRET is not provided in local dev
const ephemeralFallbackSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: parsePositiveInt(process.env.PORT, 4000),
  host:
    (process.env.HOST ?? '').trim() ||
    (process.env.NODE_ENV === 'production' || process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1'),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isCloudRun: Boolean(process.env.K_SERVICE),
  allowedOrigins,
  geminiApiKey: (process.env.GEMINI_API_KEY ?? '').trim(),
  geminiModel: (process.env.GEMINI_MODEL ?? 'gemini-3-flash-preview').trim(),
  ssoHmacSecret:
    (process.env.SSO_HMAC_SECRET ?? '').trim() || ephemeralFallbackSecret,
  rateLimitWindowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60_000),
  rateLimitMaxGeneral: parsePositiveInt(process.env.RATE_LIMIT_MAX_GENERAL, 120),
  rateLimitMaxAi: parsePositiveInt(process.env.RATE_LIMIT_MAX_AI, 30),
} as const;
