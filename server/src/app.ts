import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAiRouter } from './routes/aiRoutes.js';
import { createCommunityRouter } from './routes/communityRoutes.js';
import { createRewardsRouter } from './routes/rewardsRoutes.js';
import { CommunityStore } from './services/communityStore.js';
import { RewardsStore } from './services/rewardsStore.js';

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

  app.use('/api/ai', createAiRouter(rewardsStore));
  app.use('/api/rewards', createRewardsRouter(rewardsStore));
  app.use('/api', createCommunityRouter(communityStore));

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

  app.use(errorHandler);

  return app;
}
