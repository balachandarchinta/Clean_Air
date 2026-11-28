import crypto from 'node:crypto';
import type {
  CommunityChallenge,
  CommunityObservation,
  DualTrackPoint,
  ObservationCategory,
  ObservationSeverity,
  TriageResult,
} from '../types.js';
import { sanitizePlainText } from '../utils/sanitize.js';

const MAX_OBSERVATIONS = 100;

const INITIAL_OBSERVATIONS: CommunityObservation[] = [
  {
    id: 'obs_seed_1',
    category: 'waste_burning',
    locality: 'Delhi NCR – Indirapuram',
    landmark: 'Shakti Khand 2 Park Corner',
    description:
      'Dry leaf pile smoldering near the walking track entrance creating hazy smoke downwind.',
    severity: 'high',
    reportedAt: new Date(Date.now() - 45 * 60_000).toISOString(),
    triage: {
      classification: 'Open Biomass / Municipal Waste Burning Plume',
      urgency: 'Immediate',
      likelySource: 'Uncontrolled leaf, garbage, or plastic burning (high PM2.5, CO & toxic VOCs)',
      immediateActions: [
        'Close downwind windows near Shakti Khand 2 Park Corner immediately until visible smoke clears.',
        'Keep children, seniors, and asthma patients indoors; wear an N95 mask if crossing the plume.',
      ],
      escalationGuidance:
        'Log photo/location with your Municipal Corporation / Sameer App helpline for rapid extinguishing.',
      source: 'deterministic-fallback',
    },
  },
  {
    id: 'obs_seed_2',
    category: 'construction_dust',
    locality: 'Bengaluru – Indiranagar',
    landmark: '100 Feet Road Metro Pillar 74',
    description:
      'Uncovered sand unloading and road-cutting dust drifting across the pedestrian footpath.',
    severity: 'moderate',
    reportedAt: new Date(Date.now() - 120 * 60_000).toISOString(),
    triage: {
      classification: 'Uncovered Construction & Coarse Dust Dispersion',
      urgency: 'Elevated',
      likelySource: 'Dry excavation, cement mixing, or uncovered debris hauling (high PM10)',
      immediateActions: [
        'Reroute walks 100m upwind of 100 Feet Road Metro Pillar 74 during active earthwork hours.',
        'Use wet-mopping near balcony doors and wear a fitted mask while waiting nearby.',
      ],
      escalationGuidance:
        'Request green-net shrouding and water sprinkling via the local civic grievance portal.',
      source: 'deterministic-fallback',
    },
  },
  {
    id: 'obs_seed_3',
    category: 'traffic_exhaust',
    locality: 'Chennai – Thiruvanmiyur',
    landmark: 'LB Road Signal Junction',
    description:
      'Heavy evening bus and two-wheeler idling queue creating thick exhaust pocket at the crossing.',
    severity: 'moderate',
    reportedAt: new Date(Date.now() - 210 * 60_000).toISOString(),
    triage: {
      classification: 'Severe Roadside Vehicle Idling & Exhaust Pocket',
      urgency: 'Elevated',
      likelySource: 'Diesel/petrol tailpipe congestion (elevated NO2, ultrafine PM2.5 & black carbon)',
      immediateActions: [
        'Set car/cab AC to internal recirculation while passing this bottleneck.',
        'Pedestrians and cyclists should shift to parallel residential streets during rush hour.',
      ],
      escalationGuidance:
        'Flag chronic bottleneck idling to local traffic police or RWA green-corridor group.',
      source: 'deterministic-fallback',
    },
  },
];

const BASE_CHALLENGES: Omit<CommunityChallenge, 'joined'>[] = [
  {
    id: 'rwa-zero-leaf-burn',
    title: 'RWA Zero-Leaf-Burning & Composting Pledge',
    groupType: 'Apartment RWA',
    locality: 'Delhi NCR – Indirapuram',
    summary:
      '140 apartments composting winter garden litter instead of open burning near society gates.',
    participantsCount: 86,
    targetParticipants: 120,
    weeklyActionsLogged: 214,
    rewardPtsHint: 30,
  },
  {
    id: 'school-no-idle-zone',
    title: 'School Gate Zero-Idling Drop-Off Corridor',
    groupType: 'School',
    locality: 'Bengaluru – Indiranagar',
    summary:
      'Parents and school vans switching engines off during 20-minute pickup windows to protect children.',
    participantsCount: 64,
    targetParticipants: 100,
    weeklyActionsLogged: 178,
    rewardPtsHint: 25,
  },
  {
    id: 'workplace-smog-carpool',
    title: 'Workplace Smog-Day Carpool & Metro Sprint',
    groupType: 'Workplace',
    locality: 'Mumbai – Bandra',
    summary:
      'Office teams pooling commutes or shifting to Metro rail on days with US AQI > 150.',
    participantsCount: 112,
    targetParticipants: 150,
    weeklyActionsLogged: 295,
    rewardPtsHint: 30,
  },
];

const DUAL_TRACK_SERIES: DualTrackPoint[] = [
  { day: 'Mon', communityActions: 120, stationUsAqi: 188 },
  { day: 'Tue', communityActions: 156, stationUsAqi: 212 },
  { day: 'Wed', communityActions: 184, stationUsAqi: 195 },
  { day: 'Thu', communityActions: 210, stationUsAqi: 244 },
  { day: 'Fri', communityActions: 248, stationUsAqi: 229 },
  { day: 'Sat', communityActions: 276, stationUsAqi: 174 },
  { day: 'Sun', communityActions: 312, stationUsAqi: 198 },
];

export class CommunityStore {
  private readonly observations: CommunityObservation[] = [...INITIAL_OBSERVATIONS];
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
    return BASE_CHALLENGES.map((c) => ({
      ...c,
      participantsCount: c.participantsCount + (joinedSet.has(c.id) ? 1 : 0),
      joined: joinedSet.has(c.id),
    }));
  }

  public toggleJoinChallenge(
    clientId: string,
    challengeId: string
  ): { ok: true; challenges: CommunityChallenge[] } | { ok: false; status: number; error: string } {
    if (!BASE_CHALLENGES.some((c) => c.id === challengeId)) {
      return { ok: false, status: 404, error: 'Challenge not found.' };
    }

    let joinedSet = this.joinedByClient.get(clientId);
    if (!joinedSet) {
      if (this.joinedByClient.size >= 500) {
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
      series: DUAL_TRACK_SERIES,
      transparencyNote:
        'Why two separate tracks? Community Participation measures verified local actions logged by CleanAir members. Measured Station AQI reflects regional weather, wind inversion, traffic, and industrial emissions—so rising participation does NOT imply causality over city-wide AQI swings.',
    };
  }
}
