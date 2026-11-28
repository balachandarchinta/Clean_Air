import { Router, type NextFunction, type Request, type Response } from 'express';
import { triageObservation } from '../services/aiService.js';
import type { CommunityStore } from '../services/communityStore.js';
import { sanitizeClientId, sanitizePlainText } from '../utils/sanitize.js';
import { createObservationSchema, joinChallengeSchema } from '../validation/schemas.js';

export function createCommunityRouter(communityStore: CommunityStore): Router {
  const router = Router();

  router.get('/observations', (req: Request, res: Response) => {
    const clientId = sanitizeClientId(req.header('x-client-id'));
    res.json({
      observations: communityStore.listObservations(),
      challenges: communityStore.getChallenges(clientId),
      dualTrack: communityStore.getDualTrackProgress(),
    });
  });

  router.post('/observations', async (req: Request, res: Response, next: NextFunction) => {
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

  router.post('/challenges/toggle', (req: Request, res: Response, next: NextFunction) => {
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

  return router;
}
