import { useCallback, useEffect, useRef, useState } from 'react';
import { FALLBACK_WALLET } from '../constants/fallbacks';
import {
  ApiError,
  fetchWallet,
  postAiMissions,
  postCompleteMission,
  postRedeemVoucher,
  verifyVoucherCode,
} from '../services/apiClient';
import type { AirContextPayload, RedemptionRecord, WalletSnapshot } from '../types/cleanair';

function formatApiError(err: unknown, offlineFallback: string): string {
  return err instanceof ApiError ? err.message : offlineFallback;
}

export function useRewardsWallet() {
  const [wallet, setWallet] = useState<WalletSnapshot>(FALLBACK_WALLET);
  const [loading, setLoading] = useState<boolean>(true);
  const [serverSynced, setServerSynced] = useState<boolean>(false);
  const [busyMissionId, setBusyMissionId] = useState<string | null>(null);
  const [adaptingMissions, setAdaptingMissions] = useState<boolean>(false);
  const [redeemingVoucherId, setRedeemingVoucherId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
      setErrorMessage(
        'Rewards server unreachable — showing cached offline catalog (redemption requires server verification).'
      );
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

  const completeMission = useCallback(async (missionId: string): Promise<boolean> => {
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
      setErrorMessage(
        formatApiError(err, 'Could not verify mission completion while offline.')
      );
      return false;
    } finally {
      setBusyMissionId(null);
    }
  }, []);

  const adaptMissions = useCallback(async (context: AirContextPayload): Promise<void> => {
    setAdaptingMissions(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await postAiMissions(context);
      setWallet(result.wallet);
      setServerSynced(true);
      const engineLabel = result.source === 'gemini' ? 'Gemini AI' : 'Deterministic Engine';
      setStatusMessage(
        `Missions adapted for ${context.locality} (US AQI ${Math.round(context.usAqi)}, ${engineLabel}).`
      );
    } catch (err) {
      setErrorMessage(formatApiError(err, 'Unable to adapt missions while offline.'));
    } finally {
      setAdaptingMissions(false);
    }
  }, []);

  const redeemVoucher = useCallback(
    async (voucherId: string): Promise<RedemptionRecord | null> => {
      setRedeemingVoucherId(voucherId);
      setErrorMessage(null);
      setStatusMessage(null);
      try {
        const result = await postRedeemVoucher(voucherId);
        setWallet(result.wallet);
        setServerSynced(true);
        setStatusMessage(
          `Redeemed "${result.redemption.voucherTitle}"! Voucher code ${result.redemption.code} issued.`
        );
        return result.redemption;
      } catch (err) {
        setErrorMessage(
          formatApiError(err, 'Voucher redemption requires a live server connection.')
        );
        return null;
      } finally {
        setRedeemingVoucherId(null);
      }
    },
    []
  );

  const checkVoucherCode = useCallback(
    (code: string) => verifyVoucherCode(code),
    []
  );

  return {
    wallet,
    loading,
    serverSynced,
    busyMissionId,
    adaptingMissions,
    redeemingVoucherId,
    statusMessage,
    errorMessage,
    loadWallet,
    completeMission,
    adaptMissions,
    redeemVoucher,
    checkVoucherCode,
  };
}
