import { Router, type NextFunction, type Request, type Response } from 'express';
import type { RewardsStore } from '../services/rewardsStore.js';
import { verifySsoToken } from '../utils/crypto.js';
import { sanitizeClientId, sanitizePlainText } from '../utils/sanitize.js';
import { completeMissionSchema, redeemVoucherSchema } from '../validation/schemas.js';

export function createRewardsRouter(rewardsStore: RewardsStore): Router {
  const router = Router();

  router.get('/wallet', (req: Request, res: Response) => {
    const clientId = sanitizeClientId(req.header('x-client-id'));
    res.json(rewardsStore.getSnapshot(clientId));
  });

  router.post('/missions/complete', (req: Request, res: Response, next: NextFunction) => {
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

  router.post('/redeem', (req: Request, res: Response, next: NextFunction) => {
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

  router.get('/vouchers/:code/verify', (req: Request, res: Response) => {
    const rawCode = typeof req.params.code === 'string' ? req.params.code : '';
    const cleanCode = sanitizePlainText(rawCode, 40);
    const verification = rewardsStore.verifyVoucherCode(cleanCode);
    if (!verification.valid) {
      res.status(404).json({ valid: false, error: 'Voucher code not found.' });
      return;
    }
    res.json(verification);
  });

  router.get('/sso/verify', (req: Request, res: Response) => {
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

  return router;
}
