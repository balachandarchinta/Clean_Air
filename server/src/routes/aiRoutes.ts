import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  generateAdaptedMissions,
  generateChatGuidance,
  triageObservation,
} from '../services/aiService.js';
import type { RewardsStore } from '../services/rewardsStore.js';
import { sanitizeClientId, sanitizePlainText } from '../utils/sanitize.js';
import {
  chatRequestSchema,
  missionsRequestSchema,
  triageRequestSchema,
} from '../validation/schemas.js';

export function createAiRouter(rewardsStore: RewardsStore): Router {
  const router = Router();

  router.post('/chat', async (req: Request, res: Response, next: NextFunction) => {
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

  router.post('/missions', async (req: Request, res: Response, next: NextFunction) => {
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

  router.post('/triage', async (req: Request, res: Response, next: NextFunction) => {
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

  return router;
}
