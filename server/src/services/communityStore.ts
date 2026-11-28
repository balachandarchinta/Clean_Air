import crypto from 'node:crypto';
import {
  BASE_CHALLENGES,
  createInitialObservations,
  DUAL_TRACK_SERIES,
  DUAL_TRACK_TRANSPARENCY_NOTE,
} from '../constants/communityData.js';
import type {
  CommunityChallenge,
  CommunityObservation,
  DualTrackPoint,
  ObservationCategory,
  ObservationSeverity,
  StoreResult,
  TriageResult,
} from '../types.js';
import { sanitizePlainText } from '../utils/sanitize.js';

const MAX_OBSERVATIONS = 100;
const MAX_TRACKED_CLIENTS = 500;

export class CommunityStore {
  private readonly observations: CommunityObservation[] = createInitialObservations();
  private readonly joinedByClient = new Map<string, Set<string>>();

  public listObservations(): CommunityObservation[] {
    return [...this.observations];
  }

  public addObservation(input: {
    category: ObservationCategory;
    locality: string;
    landmark: string;
    description: string;
    severity: ObservationSeverity;
    triage: TriageResult;
  }): CommunityObservation {
    const record: CommunityObservation = {
      id: `obs_${crypto.randomBytes(6).toString('hex')}`,
      category: input.category,
      locality: sanitizePlainText(input.locality, 120),
      landmark: sanitizePlainText(input.landmark, 120),
      description: sanitizePlainText(input.description, 500),
      severity: input.severity,
      reportedAt: new Date().toISOString(),
      triage: input.triage,
    };

    this.observations.unshift(record);
    if (this.observations.length > MAX_OBSERVATIONS) {
      this.observations.length = MAX_OBSERVATIONS;
    }
    return record;
  }

  public getChallenges(clientId: string): CommunityChallenge[] {
    const joinedSet = this.joinedByClient.get(clientId) ?? new Set<string>();
    return BASE_CHALLENGES.map((challenge) => {
      const joined = joinedSet.has(challenge.id);
      return {
        ...challenge,
        participantsCount: challenge.participantsCount + (joined ? 1 : 0),
        joined,
      };
    });
  }

  public toggleJoinChallenge(
    clientId: string,
    challengeId: string
  ): StoreResult<{ challenges: CommunityChallenge[] }> {
    if (!BASE_CHALLENGES.some((c) => c.id === challengeId)) {
      return { ok: false, status: 404, error: 'Challenge not found.' };
    }

    let joinedSet = this.joinedByClient.get(clientId);
    if (!joinedSet) {
      if (this.joinedByClient.size >= MAX_TRACKED_CLIENTS) {
        const firstKey = this.joinedByClient.keys().next().value;
        if (firstKey) this.joinedByClient.delete(firstKey);
      }
      joinedSet = new Set<string>();
      this.joinedByClient.set(clientId, joinedSet);
    }

    if (joinedSet.has(challengeId)) {
      joinedSet.delete(challengeId);
    } else {
      joinedSet.add(challengeId);
    }

    return { ok: true, challenges: this.getChallenges(clientId) };
  }

  public getDualTrackProgress(): {
    series: DualTrackPoint[];
    transparencyNote: string;
  } {
    return {
      series: [...DUAL_TRACK_SERIES],
      transparencyNote: DUAL_TRACK_TRANSPARENCY_NOTE,
    };
  }
}
