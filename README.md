# CleanAir – AI-Powered Clean Air Action Companion

**Live Deployment (Google Cloud Run):** https://cleanair-companion-816331510983.asia-south1.run.app

A mobile-first, production-grade web application helping individuals, families, students, commuters, and workplace teams navigate severe urban smog through personalized daily guidance, low-cost indoor air hacks, timely proactive alerts, transparent impact metrics, community incident triage, and server-verified Eco-Rewards.

## Architecture

- **`client/`**: React 18 + TypeScript (`strict: true`), Vite, Tailwind CSS, Lucide Icons
  - `src/components/` — Modular UI components + React Error Boundaries
  - `src/hooks/` — `useLiveLocation`, `useAirTelemetry`, `useCleanAirAI`, `useRewardsWallet`
  - `src/services/` — Open-Meteo / Nominatim client with 10-min bounded TTL cache & `AbortController`, plus typed backend API client
  - `src/utils/` — `TtlCache`, `haversineMeters`, plain-text sanitizer, forecast window analyzer
  - `src/types/` — Shared strict TypeScript interfaces
- **`server/`**: Node.js + Express (TypeScript), Zod schema validation, Helmet, strict CORS, per-IP rate limiting, 16 KB body limit
  - `POST /api/ai/chat` — Context-injected Gemini (`gemini-3-flash-preview`) assistant with delimiter-based prompt-injection defense & deterministic fallback
  - `POST /api/ai/missions` — Persona & AQI-adapted mission generator
  - `POST /api/ai/triage` — Hyperlocal pollution report classifier & protective action generator
  - `GET /api/rewards/wallet`, `POST /api/rewards/missions/complete`, `POST /api/rewards/redeem`, `GET /api/rewards/vouchers/:code/verify`, `GET /api/rewards/sso/verify` — Server-enforced 340+ Pts rewards ledger, cryptographic voucher codes (`crypto.randomBytes`), and HMAC-SHA256 SSO tokens
  - `GET /api/observations`, `POST /api/observations`, `POST /api/challenges/toggle` — Sanitized community incident feed, local challenges, and transparent dual-track progress

## Local Setup & Execution

```bash
# 1. Install dependencies
npm install

# 2. Configure optional backend secrets (Gemini API key & HMAC secret)
cp .env.example .env

# 3. Start both backend (port 4000) and frontend (port 5173)
npm run dev
```

## Verification & Testing

```bash
npm run typecheck
npm run lint
npm run build
npm run verify:secrets
npm run test
npx playwright test
```
