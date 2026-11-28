import { describe, expect, it } from 'vitest';
import { CommunityStore } from '../src/services/communityStore.js';
import { INITIAL_POINTS, RewardsStore } from '../src/services/rewardsStore.js';
import type { MissionItem, TriageResult } from '../src/types.js';

const SAMPLE_TRIAGE: TriageResult = {
  classification: 'Open Biomass / Municipal Waste Burning Plume',
  urgency: 'Immediate',
  likelySource: 'Leaf burning',
  immediateActions: ['Close downwind windows immediately.'],
  escalationGuidance: 'Report to municipal helpline.',
  source: 'deterministic-fallback',
};

function makeMission(id: string, points: number): MissionItem {
  return {
    id,
    title: `Mission ${id}`,
    description: 'Bounded store test mission description.',
    category: 'indoor_air',
    points,
    estimatedExposureReduction: 'Est. 20%',
    estimatedEmissionsAvoided: '0 kg',
    impactScopeNote: 'Personal only',
    persona: 'family',
    adaptedForAqi: 180,
  };
}

describe('Bounded In-Memory Store Eviction & Limits', () => {
  it('enforces RewardsStore session eviction (max 500), point clamping [15, 40], mission registry bound (40), and redemption cap (25)', () => {
    const store = new RewardsStore();

    // Seed 500 wallets; complete a mission on wallet_0 so we can detect eviction when wallet_500 arrives
    const firstSnap = store.getSnapshot('wallet_0');
    const firstMissionId = firstSnap.missions[0]?.id ?? '';
    expect(store.completeMission('wallet_0', firstMissionId).ok).toBe(true);
    expect(store.getSnapshot('wallet_0').balancePts).toBeGreaterThan(INITIAL_POINTS);

    for (let i = 1; i < 500; i += 1) {
      store.getSnapshot(`wallet_${i}`);
    }

    // Touch wallet_0 so wallet_1 becomes oldest, then add wallet_500 -> wallet_1 evicted, wallet_0 retained
    store.getSnapshot('wallet_0');
    store.getSnapshot('wallet_500');
    expect(store.getSnapshot('wallet_0').balancePts).toBeGreaterThan(INITIAL_POINTS);

    // Clamp mission points to [15, 40] and bound mission registry to 40
    const clamped = store.registerMissions('wallet_clamped', [
      makeMission('m_low', 5),
      makeMission('m_high', 999),
    ]);
    expect(clamped[0]?.points).toBe(15);
    expect(clamped[1]?.points).toBe(40);

    for (let batch = 0; batch < 12; batch += 1) {
      store.registerMissions(
        'wallet_registry_cap',
        Array.from({ length: 4 }, (_, idx) => makeMission(`reg_${batch}_${idx}`, 30))
      );
    }
    // Earliest missions beyond cap of 40 are evicted while latest remain completable
    expect(store.completeMission('wallet_registry_cap', 'reg_0_0').ok).toBe(false);
    expect(store.completeMission('wallet_registry_cap', 'reg_11_3').ok).toBe(true);

    // Cap redemptions list at 25 per wallet (give wallet enough points via valid 40-pt missions)
    for (let round = 0; round < 105; round += 1) {
      const mId = `earn_${round}`;
      store.registerMissions('wallet_big', [makeMission(mId, 40)]);
      store.completeMission('wallet_big', mId);
    }
    let lastCode = '';
    for (let r = 0; r < 27; r += 1) {
      const res = store.redeemVoucher('wallet_big', 'metro-ev-pass');
      expect(res.ok).toBe(true);
      if (res.ok) lastCode = res.redemption.code;
    }
    expect(store.getSnapshot('wallet_big').redemptions).toHaveLength(25);
    expect(store.verifyVoucherCode(lastCode).valid).toBe(true);
  });

  it('enforces CommunityStore observation cap (100) and client challenge map bound (500)', () => {
    const store = new CommunityStore();

    for (let i = 0; i < 110; i += 1) {
      store.addObservation({
        category: 'waste_burning',
        locality: 'Delhi NCR – Indirapuram',
        landmark: `Landmark ${i}`,
        description: `Observation number ${i} with smoke plume`,
        severity: 'moderate',
        triage: SAMPLE_TRIAGE,
      });
    }

    const list = store.listObservations();
    expect(list).toHaveLength(100);
    expect(list[0]?.landmark).toBe('Landmark 109');

    // Fill 500 clients joining a challenge, then add 501st -> oldest client evicted cleanly
    for (let c = 0; c < 501; c += 1) {
      const res = store.toggleJoinChallenge(`client_${c}`, 'rwa-zero-leaf-burn');
      expect(res.ok).toBe(true);
    }

    const client0Challenges = store.getChallenges('client_0');
    const client500Challenges = store.getChallenges('client_500');
    expect(client0Challenges.find((ch) => ch.id === 'rwa-zero-leaf-burn')?.joined).toBe(false);
    expect(client500Challenges.find((ch) => ch.id === 'rwa-zero-leaf-burn')?.joined).toBe(true);
  });
});
