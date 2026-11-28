import type { CommunityChallenge, CommunityObservation, DualTrackPoint } from '../types.js';

export const DUAL_TRACK_TRANSPARENCY_NOTE =
  'Why two separate tracks? Community Participation measures verified local actions logged by CleanAir members. Measured Station AQI reflects regional weather, wind inversion, traffic, and industrial emissions—so rising participation does NOT imply causality over city-wide AQI swings.';

export function createInitialObservations(): CommunityObservation[] {
  const now = Date.now();
  return [
    {
      id: 'obs_seed_1',
      category: 'waste_burning',
      locality: 'Delhi NCR – Indirapuram',
      landmark: 'Shakti Khand 2 Park Corner',
      description:
        'Dry leaf pile smoldering near the walking track entrance creating hazy smoke downwind.',
      severity: 'high',
      reportedAt: new Date(now - 45 * 60_000).toISOString(),
      triage: {
        classification: 'Open Biomass / Municipal Waste Burning Plume',
        urgency: 'Immediate',
        likelySource:
          'Uncontrolled leaf, garbage, or plastic burning (high PM2.5, CO & toxic VOCs)',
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
      reportedAt: new Date(now - 120 * 60_000).toISOString(),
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
      reportedAt: new Date(now - 210 * 60_000).toISOString(),
      triage: {
        classification: 'Severe Roadside Vehicle Idling & Exhaust Pocket',
        urgency: 'Elevated',
        likelySource:
          'Diesel/petrol tailpipe congestion (elevated NO2, ultrafine PM2.5 & black carbon)',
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
}

export const BASE_CHALLENGES: readonly Omit<CommunityChallenge, 'joined'>[] = [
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
    summary: 'Office teams pooling commutes or shifting to Metro rail on days with US AQI > 150.',
    participantsCount: 112,
    targetParticipants: 150,
    weeklyActionsLogged: 295,
    rewardPtsHint: 30,
  },
];

export const DUAL_TRACK_SERIES: readonly DualTrackPoint[] = [
  { day: 'Mon', communityActions: 120, stationUsAqi: 188 },
  { day: 'Tue', communityActions: 156, stationUsAqi: 212 },
  { day: 'Wed', communityActions: 184, stationUsAqi: 195 },
  { day: 'Thu', communityActions: 210, stationUsAqi: 244 },
  { day: 'Fri', communityActions: 248, stationUsAqi: 229 },
  { day: 'Sat', communityActions: 276, stationUsAqi: 174 },
  { day: 'Sun', communityActions: 312, stationUsAqi: 198 },
];
