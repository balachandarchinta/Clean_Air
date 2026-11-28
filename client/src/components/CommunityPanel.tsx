import { memo, useCallback, useEffect, useState } from 'react';
import { DEFAULT_TRANSPARENCY_NOTE, FALLBACK_DUAL_TRACK } from '../constants/fallbacks';
import { fetchCommunityData, postToggleChallenge } from '../services/apiClient';
import type {
  CommunityChallenge,
  CommunityObservation,
  DualTrackPoint,
} from '../types/cleanair';
import { ChallengeGrid } from './community/ChallengeGrid';
import { DualTrackChart } from './community/DualTrackChart';
import { ObservationFeed } from './community/ObservationFeed';
import { ObservationForm } from './community/ObservationForm';

interface CommunityPanelProps {
  locality: string;
  usAqi: number;
}

export const CommunityPanel = memo(function CommunityPanel({
  locality,
  usAqi,
}: CommunityPanelProps) {
  const [observations, setObservations] = useState<CommunityObservation[]>([]);
  const [challenges, setChallenges] = useState<CommunityChallenge[]>([]);
  const [dualTrack, setDualTrack] = useState<DualTrackPoint[]>(FALLBACK_DUAL_TRACK);
  const [transparencyNote, setTransparencyNote] = useState<string>(DEFAULT_TRANSPARENCY_NOTE);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchCommunityData(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setObservations(data.observations);
        setChallenges(data.challenges);
        setDualTrack(data.dualTrack.series);
        setTransparencyNote(data.dualTrack.transparencyNote);
        setLoadError(null);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setLoadError('Community server unreachable — showing offline progress overview.');
      });
    return () => controller.abort();
  }, []);

  const handleToggleChallenge = useCallback(async (challengeId: string) => {
    setTogglingId(challengeId);
    try {
      const res = await postToggleChallenge(challengeId);
      setChallenges(res.challenges);
      setLoadError(null);
    } catch {
      setLoadError('Challenge updates require a live server connection.');
    } finally {
      setTogglingId(null);
    }
  }, []);

  return (
    <div className="space-y-5">
      <ObservationForm locality={locality} usAqi={usAqi} onSubmitted={setObservations} />

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-950"
        >
          {loadError}
        </div>
      )}

      <DualTrackChart series={dualTrack} transparencyNote={transparencyNote} />

      <ChallengeGrid
        challenges={challenges}
        togglingId={togglingId}
        onToggleChallenge={handleToggleChallenge}
      />

      <ObservationFeed observations={observations} />
    </div>
  );
});
