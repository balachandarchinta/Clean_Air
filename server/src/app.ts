import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { config } from './config.js';
import {
  generateAdaptedMissions,
  generateChatGuidance,
  triageObservation,
} from './services/aiService.js';
import { CommunityStore } from './services/communityStore.js';
import { RewardsStore } from './services/rewardsStore.js';
import { verifySsoToken } from './utils/crypto.js';
import { sanitizeClientId, sanitizePlainText } from './utils/sanitize.js';
import {
  chatRequestSchema,
  completeMissionSchema,
  createObservationSchema,
  joinChallengeSchema,
  missionsRequestSchema,
  redeemVoucherSchema,
  triageRequestSchema,
} from './validation/schemas.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface CreateAppOptions {
  rateLimitMaxGeneral?: number;
  rateLimitMaxAi?: number;
  rateLimitWindowMs?: number;
  allowedOrigins?: string[];
  serveStaticClient?: boolean;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  const rewardsStore = new RewardsStore();
  const communityStore = new CommunityStore();

  const allowedOrigins = options.allowedOrigins ?? config.allowedOrigins;
  const windowMs = options.rateLimitWindowMs ?? config.rateLimitWindowMs;
  const maxGeneral = options.rateLimitMaxGeneral ?? config.rateLimitMaxGeneral;
  const maxAi = options.rateLimitMaxAi ?? config.rateLimitMaxAi;

  if (config.nodeEnv === 'production' || config.isCloudRun) {
    app.set('trust proxy', 1);
  }

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: [
            "'self'",
            'https://air-quality-api.open-meteo.com',
            'https://api.open-meteo.com',
            'https://nominatim.openstreetmap.org',
          ],
          objectSrc: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.header('origin');
      const host = req.header('host');
      const isSameOrigin =
        Boolean(origin && host) &&
        (origin === `https://${host}` || origin === `http://${host}`);

      if (!origin || isSameOrigin || allowedOrigins.includes(origin)) {
        callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'X-Client-Id'],
          maxAge: 600,
        });
        return;
      }

      callback(new Error('Origin not allowed by CORS policy'));
    })
  );

  // Strict 16kb JSON body cap against oversized payload attacks
  app.use(express.json({ limit: '16kb', strict: true }));

  const generalLimiter = rateLimit({
    windowMs,
    max: maxGeneral,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests. Please wait a moment and try again.',
    },
  });

  const aiLimiter = rateLimit({
    windowMs,
    max: maxAi,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'AI guidance rate limit reached. Please pause briefly before sending another request.',
    },
  });

  app.use('/api', generalLimiter);
  app.use('/api/ai', aiLimiter);

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'cleanair-api',
      geminiConfigured: Boolean(config.geminiApiKey),
      model: config.geminiApiKey ? config.geminiModel : 'deterministic-fallback',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/ai/chat', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = chatRequestSchema.parse(req.body);
      const response = await generateChatGuidance(
        parsed.message,
        parsed.context,
        parsed.history ?? []
      );
      res.json(response);
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/missions', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = sanitizeClientId(req.header('x-client-id'));
      const parsed = missionsRequestSchema.parse(req.body);
      const { missions, source } = await generateAdaptedMissions(parsed.context);
      const registered = rewardsStore.registerMissions(clientId, missions);
      res.json({
        missions: registered,
        source,
        wallet: rewardsStore.getSnapshot(clientId),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/ai/triage', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = triageRequestSchema.parse(req.body);
      const triage = await triageObservation({
        ...parsed,
        locality: sanitizePlainText(parsed.locality, 120),
        landmark: sanitizePlainText(parsed.landmark, 120),
        description: sanitizePlainText(parsed.description, 500),
      });
      res.json({ triage });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rewards/wallet', (req: Request, res: Response) => {
    const clientId = sanitizeClientId(req.header('x-client-id'));
    res.json(rewardsStore.getSnapshot(clientId));
  });

  app.post('/api/rewards/missions/complete', (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = sanitizeClientId(req.header('x-client-id'));
      const parsed = completeMissionSchema.parse(req.body);
      const result = rewardsStore.completeMission(clientId, parsed.missionId);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({
        creditedPts: result.creditedPts,
        wallet: result.wallet,
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/rewards/redeem', (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = sanitizeClientId(req.header('x-client-id'));
      const parsed = redeemVoucherSchema.parse(req.body);
      const result = rewardsStore.redeemVoucher(clientId, parsed.voucherId);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.status(201).json({
        redemption: result.redemption,
        wallet: result.wallet,
      });
    } catch (err) {
      next(err);
    }
  });

  app.get('/api/rewards/vouchers/:code/verify', (req: Request, res: Response) => {
    const rawCode = typeof req.params.code === 'string' ? req.params.code : '';
    const cleanCode = sanitizePlainText(rawCode, 40);
    const verification = rewardsStore.verifyVoucherCode(cleanCode);
    if (!verification.valid) {
      res.status(404).json({ valid: false, error: 'Voucher code not found.' });
      return;
    }
    res.json(verification);
  });

  app.get('/api/rewards/sso/verify', (req: Request, res: Response) => {
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    const verification = verifySsoToken(token);
    if (!verification.valid) {
      res.status(401).json({ valid: false, error: 'Invalid or expired SSO token.' });
      return;
    }
    res.json({
      valid: true,
      pts: verification.payload?.pts,
      exp: verification.payload?.exp,
    });
  });

  app.get('/api/observations', (req: Request, res: Response) => {
    const clientId = sanitizeClientId(req.header('x-client-id'));
    res.json({
      observations: communityStore.listObservations(),
      challenges: communityStore.getChallenges(clientId),
      dualTrack: communityStore.getDualTrackProgress(),
    });
  });

  app.post('/api/observations', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = createObservationSchema.parse(req.body);
      const cleanLocality = sanitizePlainText(parsed.locality, 120);
      const cleanLandmark = sanitizePlainText(parsed.landmark, 120);
      const cleanDescription = sanitizePlainText(parsed.description, 500);

      if (cleanLandmark.length < 2 || cleanDescription.length < 5) {
        res.status(400).json({
          error:
            'Observation landmark and description must contain meaningful plain text after sanitization.',
        });
        return;
      }

      const triage = await triageObservation({
        category: parsed.category,
        locality: cleanLocality,
        landmark: cleanLandmark,
        description: cleanDescription,
        severity: parsed.severity,
        usAqi: parsed.usAqi,
      });

      const observation = communityStore.addObservation({
        category: parsed.category,
        locality: cleanLocality,
        landmark: cleanLandmark,
        description: cleanDescription,
        severity: parsed.severity,
        triage,
      });

      res.status(201).json({
        observation,
        observations: communityStore.listObservations(),
      });
    } catch (err) {
      next(err);
    }
  });

  app.post('/api/challenges/toggle', (req: Request, res: Response, next: NextFunction) => {
    try {
      const clientId = sanitizeClientId(req.header('x-client-id'));
      const parsed = joinChallengeSchema.parse(req.body);
      const result = communityStore.toggleJoinChallenge(clientId, parsed.challengeId);
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      res.json({ challenges: result.challenges });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  // Serve built React frontend in production / Cloud Run single-service deployment
  const shouldServeStatic =
    options.serveStaticClient ?? (config.nodeEnv === 'production' || config.isCloudRun);
  const clientDistDir = resolve(__dirname, '../../client/dist');
  const clientIndexHtml = resolve(clientDistDir, 'index.html');

  if (shouldServeStatic && existsSync(clientIndexHtml)) {
    app.use(
      express.static(clientDistDir, {
        index: false,
        maxAge: '1d',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(clientIndexHtml);
    });
  } else {
    app.use((_req: Request, res: Response) => {
      res.status(404).json({ error: 'Endpoint not found.' });
    });
  }

  // Safe centralized error handler — never leaks stack traces or internal secrets
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      res.status(400).json({
        error: 'Validation failed for request payload.',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      });
      return;
    }

    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.too.large'
    ) {
      res.status(413).json({
        error: 'Request payload exceeds the 16 KB security limit.',
      });
      return;
    }

    if (
      typeof err === 'object' &&
      err !== null &&
      'type' in err &&
      (err as { type?: string }).type === 'entity.parse.failed'
    ) {
      res.status(400).json({
        error: 'Malformed JSON body.',
      });
      return;
    }

    if (err instanceof Error && err.message.includes('CORS')) {
      res.status(403).json({
        error: 'Cross-origin request blocked by CORS policy.',
      });
      return;
    }

    res.status(500).json({
      error: 'Internal server error. Please try again shortly.',
    });
  });

  return app;
}
