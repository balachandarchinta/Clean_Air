import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ApiError,
  fetchWallet,
  postAiMissions,
  postCompleteMission,
  postRedeemVoucher,
  verifyVoucherCode,
} from '../services/apiClient';
import type { AirContextPayload, RedemptionRecord, WalletSnapshot } from '../types/cleanair';

const FALLBACK_WALLET: WalletSnapshot = {
  clientId: 'offline-session',
  balancePts: 340,
  streakDays: 4,
  completedMissionIds: [],
  missions: [],
  vouchers: [
    {
      id: 'metro-ev-pass',
      title: 'Metro/EV Pass',
      partnerName: 'CityTransit Metro & EV Mobility',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/metro-ev-pass',
      costPts: 150,
      category: 'mobility',
      description: '₹150 top-up credit for urban Metro rail or shared EV feeder shuttles.',
    },
    {
      id: 'indoor-plant',
      title: 'Indoor Air-Purifying Plant',
      partnerName: 'GreenLeaf Urban Nursery',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/greenleaf-nursery',
      costPts: 250,
      category: 'indoor_air',
      description: 'Potted Snake Plant or Areca Palm voucher for low-maintenance indoor greenery.',
    },
    {
      id: 'n95-family-pack',
      title: 'N95 Family Mask Pack',
      partnerName: 'BreatheSafe India',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/breathesafe-n95',
      costPts: 300,
      category: 'protection',
      description: 'BIS-certified N95/FFP2 5-pack in adult and child sizes for severe smog days.',
    },
    {
      id: 'hepa-voucher-250',
      title: '₹250 HEPA Filter & Monitor Voucher',
      partnerName: 'PureHome Air Labs',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/purehome-hepa',
      costPts: 340,
      category: 'indoor_air',
      description:
        '₹250 instant partner discount on true-HEPA H13 replacement filters or PM2.5 monitors.',
    },
    {
      id: 'eco-grocer-card',
      title: 'Zero-Waste Eco-Grocer Card',
      partnerName: 'EarthBasket Refill Co-op',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/earthbasket-refill',
      costPts: 500,
      category: 'eco_living',
      description: '₹500 refill-station and low-packaging local produce partner gift card.',
    },
  ],
  redemptions: [],
  ssoToken: '',
  ssoPortalUrl: 'https://rewards.cleanair-action.org/redeem?pts=340',
  impactDisclosure:
    'Eco-Rewards points recognize verified daily participation and low-emission habits, separate from city-wide ambient AQI.',
};

export function useRewardsWallet() {
  const [wallet, setWallet] = useState<WalletSnapshot>(FALLBACK_WALLET);
  const [loading, setLoading] = useState<boolean>(true);
  const [serverSynced, setServerSynced] = useState<boolean>(false);
  const [busyMissionId, setBusyMissionId] = useState<string | null>(null);
  const [adaptingMissions, setAdaptingMissions] = useState<boolean>(false);
  const [redeemingVoucherId, setRedeemingVoucherId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastRedemption, setLastRedemption] = useState<RedemptionRecord | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const loadWallet = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    try {
      const snapshot = await fetchWallet(controller.signal);
      if (controller.signal.aborted) return;
      setWallet(snapshot);
      setServerSynced(true);
      setErrorMessage(null);
    } catch {
      if (controller.signal.aborted) return;
      setServerSynced(false);
      setErrorMessage('Rewards server unreachable — showing cached offline catalog (redemption requires server verification).');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadWallet();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadWallet]);

  const completeMission = useCallback(async (missionId: string) => {
    setBusyMissionId(missionId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await postCompleteMission(missionId);
      setWallet(result.wallet);
      setServerSynced(true);
      setStatusMessage(
        `+${result.creditedPts} Eco-Rewards points verified and credited! New balance: ${result.wallet.balancePts} Pts.`
      );
      return true;
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Could not verify mission completion while offline.';
      setErrorMessage(msg);
      return false;
    } finally {
      setBusyMissionId(null);
    }
  }, []);

  const adaptMissions = useCallback(async (context: AirContextPayload) => {
    setAdaptingMissions(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await postAiMissions(context);
      setWallet(result.wallet);
      setServerSynced(true);
      setStatusMessage(
        `Missions adapted for ${context.locality} (US AQI ${Math.round(context.usAqi)}, ${
          result.source === 'gemini' ? 'Gemini AI' : 'Deterministic Engine'
        }).`
      );
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to adapt missions while offline.';
      setErrorMessage(msg);
    } finally {
      setAdaptingMissions(false);
    }
  }, []);

  const redeemVoucher = useCallback(async (voucherId: string) => {
    setRedeemingVoucherId(voucherId);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await postRedeemVoucher(voucherId);
      setWallet(result.wallet);
      setLastRedemption(result.redemption);
      setServerSynced(true);
      setStatusMessage(
        `Redeemed "${result.redemption.voucherTitle}"! Voucher code ${result.redemption.code} issued.`
      );
      return result.redemption;
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Voucher redemption requires a live server connection.';
      setErrorMessage(msg);
      return null;
    } finally {
      setRedeemingVoucherId(null);
    }
  }, []);

  const checkVoucherCode = useCallback(async (code: string) => {
    return verifyVoucherCode(code);
  }, []);

  return {
    wallet,
    loading,
    serverSynced,
    busyMissionId,
    adaptingMissions,
    redeemingVoucherId,
    statusMessage,
    errorMessage,
    lastRedemption,
    loadWallet,
    completeMission,
    adaptMissions,
    redeemVoucher,
    checkVoucherCode,
  };
}
