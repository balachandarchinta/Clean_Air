import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FALLBACK_WALLET } from '../constants/fallbacks';
import type { AirContextPayload, WalletSnapshot } from '../types/cleanair';
import { useRewardsWallet } from './useRewardsWallet';

const LIVE_WALLET: WalletSnapshot = {
  ...FALLBACK_WALLET,
  clientId: 'ca_test_wallet',
  balancePts: 340,
  missions: [
    {
      id: 'smog_seal_family',
      title: 'Seal Drafts & Wet-Mop',
      description: 'Keep roadside windows closed during peak smog.',
      category: 'indoor_air',
      points: 30,
      estimatedExposureReduction: 'Est. 25–40%',
      estimatedEmissionsAvoided: '0 kg',
      impactScopeNote: 'Personal household protection only.',
      persona: 'family',
      adaptedForAqi: 210,
    },
  ],
};

const SAMPLE_CONTEXT: AirContextPayload = {
  locality: 'Delhi NCR – Indirapuram',
  usAqi: 220,
  pm25: 170,
  pm10: 260,
  no2: 55,
  o3: 40,
  dominantPollutant: 'PM2.5',
  temperatureC: 18,
  humidityPct: 68,
  windKmh: 5,
  persona: 'family',
  isSimulated: false,
};

describe('useRewardsWallet Hook Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('loads server wallet, completes missions, adapts missions, redeems vouchers, and verifies codes', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      // 1. Initial GET /api/rewards/wallet
      .mockResolvedValueOnce(
        new Response(JSON.stringify(LIVE_WALLET), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      // 2. POST /api/rewards/missions/complete
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            creditedPts: 30,
            wallet: {
              ...LIVE_WALLET,
              balancePts: 370,
              completedMissionIds: ['smog_seal_family'],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // 3. POST /api/rewards/redeem
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            redemption: {
              id: 'rdm_1',
              voucherId: 'hepa-voucher-250',
              voucherTitle: '₹250 HEPA Filter & Monitor Voucher',
              partnerName: 'PureHome Air Labs',
              partnerUrl: 'https://rewards.cleanair-action.org/partners/purehome-hepa',
              costPts: 340,
              code: 'CAIR-TEST-1234-ABCD',
              redeemedAt: new Date().toISOString(),
              qrPayload: 'https://rewards.cleanair-action.org/verify?code=CAIR-TEST-1234-ABCD',
            },
            wallet: {
              ...LIVE_WALLET,
              balancePts: 30,
              completedMissionIds: ['smog_seal_family'],
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // 4. GET /api/rewards/vouchers/:code/verify
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            valid: true,
            voucher: {
              code: 'CAIR-TEST-1234-ABCD',
              voucherId: 'hepa-voucher-250',
              voucherTitle: '₹250 HEPA Filter & Monitor Voucher',
              partnerName: 'PureHome Air Labs',
              costPts: 340,
              redeemedAt: new Date().toISOString(),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // 5. POST /api/ai/missions
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            missions: LIVE_WALLET.missions,
            source: 'deterministic-fallback',
            wallet: { ...LIVE_WALLET, balancePts: 30 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const { result } = renderHook(() => useRewardsWallet());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.serverSynced).toBe(true);
    expect(result.current.wallet.balancePts).toBe(340);

    let completed = false;
    await act(async () => {
      completed = await result.current.completeMission('smog_seal_family');
    });
    expect(completed).toBe(true);
    expect(result.current.wallet.balancePts).toBe(370);
    expect(result.current.statusMessage).toMatch(/\+30 Eco-Rewards/);

    await act(async () => {
      const rec = await result.current.redeemVoucher('hepa-voucher-250');
      expect(rec?.code).toBe('CAIR-TEST-1234-ABCD');
    });
    expect(result.current.wallet.balancePts).toBe(30);

    const verification = await result.current.checkVoucherCode('CAIR-TEST-1234-ABCD');
    expect(verification.valid).toBe(true);

    await act(async () => {
      await result.current.adaptMissions(SAMPLE_CONTEXT);
    });
    expect(result.current.statusMessage).toMatch(/Missions adapted/i);
    expect(fetchSpy).toHaveBeenCalledTimes(5);
  });

  it('handles offline failures and server rejection errors cleanly without corrupting wallet balance', async () => {
    vi.spyOn(globalThis, 'fetch')
      // Initial load fails (offline)
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      // Redeem returns 400 insufficient balance
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: 'Insufficient points balance.' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      // Complete mission fails offline
      .mockRejectedValueOnce(new TypeError('Failed to fetch'));

    const { result } = renderHook(() => useRewardsWallet());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.serverSynced).toBe(false);
    expect(result.current.wallet.balancePts).toBe(340);
    expect(result.current.errorMessage).toMatch(/unreachable/i);

    await act(async () => {
      const redeemed = await result.current.redeemVoucher('eco-grocer-card');
      expect(redeemed).toBeNull();
    });
    expect(result.current.wallet.balancePts).toBe(340);
    expect(result.current.errorMessage).toMatch(/insufficient points/i);

    await act(async () => {
      const ok = await result.current.completeMission('smog_seal_family');
      expect(ok).toBe(false);
    });
    expect(result.current.errorMessage).toMatch(/offline/i);
  });
});
