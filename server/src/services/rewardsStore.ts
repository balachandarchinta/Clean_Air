import crypto from 'node:crypto';
import {
  INITIAL_POINTS,
  REWARDS_IMPACT_DISCLOSURE,
  VOUCHER_CATALOG,
} from '../constants/vouchers.js';
import type {
  MissionItem,
  PersonaId,
  RedemptionRecord,
  StoreResult,
  WalletSnapshot,
} from '../types.js';
import { buildSsoPortalUrl, generateVoucherCode, signSsoToken } from '../utils/crypto.js';
import { buildDeterministicMissions } from './aiService.js';

export { INITIAL_POINTS, VOUCHER_CATALOG };

const MAX_WALLET_SESSIONS = 500;
const MAX_VOUCHER_REGISTRY = 2000;

interface WalletState {
  balancePts: number;
  streakDays: number;
  streakBumpedToday: boolean;
  completedMissionIds: Set<string>;
  missionRegistry: Map<string, MissionItem>;
  activeMissions: MissionItem[];
  redemptions: RedemptionRecord[];
  lastAccessedAt: number;
}

interface VerifiedVoucherEntry {
  code: string;
  voucherId: string;
  voucherTitle: string;
  partnerName: string;
  costPts: number;
  redeemedAt: string;
  clientId: string;
}

export class RewardsStore {
  private readonly wallets = new Map<string, WalletState>();
  private readonly issuedVouchers = new Map<string, VerifiedVoucherEntry>();

  private createDefaultWallet(persona: PersonaId = 'family'): WalletState {
    const defaultMissions = buildDeterministicMissions({
      locality: 'Delhi NCR – Indirapuram',
      usAqi: 182,
      pm25: 115,
      pm10: 190,
      no2: 46,
      o3: 38,
      dominantPollutant: 'PM2.5',
      temperatureC: 21,
      humidityPct: 62,
      windKmh: 7,
      persona,
      isSimulated: false,
      safestWindowLabel: '13:00–16:00',
      peakSmogWindowLabel: '06:00–09:00',
    });

    const registry = new Map<string, MissionItem>();
    for (const mission of defaultMissions) {
      registry.set(mission.id, mission);
    }

    return {
      balancePts: INITIAL_POINTS,
      streakDays: 4,
      streakBumpedToday: false,
      completedMissionIds: new Set<string>(),
      missionRegistry: registry,
      activeMissions: defaultMissions,
      redemptions: [],
      lastAccessedAt: Date.now(),
    };
  }

  private getOrCreateWallet(clientId: string): WalletState {
    const existing = this.wallets.get(clientId);
    if (existing) {
      existing.lastAccessedAt = Date.now();
      return existing;
    }

    // Evict oldest session if bounded capacity reached
    if (this.wallets.size >= MAX_WALLET_SESSIONS) {
      let oldestKey: string | null = null;
      let oldestTs = Infinity;
      for (const [k, v] of this.wallets.entries()) {
        if (v.lastAccessedAt < oldestTs) {
          oldestTs = v.lastAccessedAt;
          oldestKey = k;
        }
      }
      if (oldestKey) {
        this.wallets.delete(oldestKey);
      }
    }

    const created = this.createDefaultWallet();
    this.wallets.set(clientId, created);
    return created;
  }

  public getSnapshot(clientId: string): WalletSnapshot {
    const wallet = this.getOrCreateWallet(clientId);
    const ssoToken = signSsoToken(clientId, wallet.balancePts);
    return {
      clientId,
      balancePts: wallet.balancePts,
      streakDays: wallet.streakDays,
      completedMissionIds: Array.from(wallet.completedMissionIds),
      missions: wallet.activeMissions,
      vouchers: [...VOUCHER_CATALOG],
      redemptions: wallet.redemptions,
      ssoToken,
      ssoPortalUrl: buildSsoPortalUrl(wallet.balancePts, ssoToken),
      impactDisclosure: REWARDS_IMPACT_DISCLOSURE,
    };
  }

  public registerMissions(clientId: string, missions: MissionItem[]): MissionItem[] {
    const wallet = this.getOrCreateWallet(clientId);
    const boundedMissions = missions.slice(0, 6).map((m) => ({
      ...m,
      // Server-side safeguard clamping points to [15, 40]
      points: Math.max(15, Math.min(40, Math.round(m.points))),
    }));

    wallet.activeMissions = boundedMissions;
    for (const m of boundedMissions) {
      wallet.missionRegistry.set(m.id, m);
    }

    // Keep mission registry bounded per wallet
    if (wallet.missionRegistry.size > 40) {
      const keys = Array.from(wallet.missionRegistry.keys());
      for (const oldKey of keys.slice(0, keys.length - 40)) {
        if (!wallet.activeMissions.some((m) => m.id === oldKey)) {
          wallet.missionRegistry.delete(oldKey);
        }
      }
    }

    return boundedMissions;
  }

  public completeMission(
    clientId: string,
    missionId: string
  ): StoreResult<{ creditedPts: number; wallet: WalletSnapshot }> {
    const wallet = this.getOrCreateWallet(clientId);
    const mission = wallet.missionRegistry.get(missionId);
    if (!mission) {
      return {
        ok: false,
        status: 404,
        error: 'Unknown mission ID. Refresh missions before completing.',
      };
    }

    if (wallet.completedMissionIds.has(missionId)) {
      return {
        ok: false,
        status: 409,
        error: 'Mission already completed for this session.',
      };
    }

    wallet.completedMissionIds.add(missionId);
    wallet.balancePts += mission.points;
    if (!wallet.streakBumpedToday) {
      wallet.streakDays += 1;
      wallet.streakBumpedToday = true;
    }

    return {
      ok: true,
      creditedPts: mission.points,
      wallet: this.getSnapshot(clientId),
    };
  }

  public redeemVoucher(
    clientId: string,
    voucherId: string
  ): StoreResult<{ redemption: RedemptionRecord; wallet: WalletSnapshot }> {
    const wallet = this.getOrCreateWallet(clientId);
    const voucher = VOUCHER_CATALOG.find((v) => v.id === voucherId);

    if (!voucher) {
      return {
        ok: false,
        status: 404,
        error: 'Invalid voucher selection.',
      };
    }

    if (voucher.costPts <= 0) {
      return {
        ok: false,
        status: 400,
        error: 'Invalid voucher pricing configuration.',
      };
    }

    if (wallet.balancePts < voucher.costPts) {
      return {
        ok: false,
        status: 400,
        error: `Insufficient points balance. You have ${wallet.balancePts} pts, but "${voucher.title}" requires ${voucher.costPts} pts.`,
      };
    }

    wallet.balancePts -= voucher.costPts;
    const code = generateVoucherCode('CAIR');
    const redeemedAt = new Date().toISOString();

    const redemption: RedemptionRecord = {
      id: `rdm_${crypto.randomBytes(6).toString('hex')}`,
      voucherId: voucher.id,
      voucherTitle: voucher.title,
      partnerName: voucher.partnerName,
      partnerUrl: voucher.partnerUrl,
      costPts: voucher.costPts,
      code,
      redeemedAt,
      qrPayload: `https://rewards.cleanair-action.org/verify?code=${encodeURIComponent(code)}`,
    };

    wallet.redemptions.unshift(redemption);
    if (wallet.redemptions.length > 25) {
      wallet.redemptions.length = 25;
    }

    if (this.issuedVouchers.size >= MAX_VOUCHER_REGISTRY) {
      const firstKey = this.issuedVouchers.keys().next().value;
      if (firstKey) {
        this.issuedVouchers.delete(firstKey);
      }
    }

    this.issuedVouchers.set(code, {
      code,
      voucherId: voucher.id,
      voucherTitle: voucher.title,
      partnerName: voucher.partnerName,
      costPts: voucher.costPts,
      redeemedAt,
      clientId,
    });

    return {
      ok: true,
      redemption,
      wallet: this.getSnapshot(clientId),
    };
  }

  public verifyVoucherCode(code: string): {
    valid: boolean;
    voucher?: Omit<VerifiedVoucherEntry, 'clientId'>;
  } {
    const normalized = code.trim().toUpperCase();
    const record = this.issuedVouchers.get(normalized);
    if (!record) {
      return { valid: false };
    }
    return {
      valid: true,
      voucher: {
        code: record.code,
        voucherId: record.voucherId,
        voucherTitle: record.voucherTitle,
        partnerName: record.partnerName,
        costPts: record.costPts,
        redeemedAt: record.redeemedAt,
      },
    };
  }
}
