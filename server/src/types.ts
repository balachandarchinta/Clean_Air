export type PersonaId = 'family' | 'commuter' | 'student' | 'workplace';

export type DominantPollutant = 'PM2.5' | 'PM10' | 'NO2' | 'O3';

export type ObservationCategory =
  | 'waste_burning'
  | 'construction_dust'
  | 'traffic_exhaust'
  | 'industrial_smoke'
  | 'generator_fumes';

export type ObservationSeverity = 'low' | 'moderate' | 'high';

export interface AirContextInput {
  locality: string;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  dominantPollutant: DominantPollutant;
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  persona: PersonaId;
  isSimulated: boolean;
  safestWindowLabel?: string;
  peakSmogWindowLabel?: string;
}

export interface ChatHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatResponse {
  reply: string;
  tradeoffNote: string;
  impactNote: string;
  disclaimer: string;
  source: 'gemini' | 'deterministic-fallback';
  model: string;
  promptInjectionBlocked?: boolean;
}

export interface MissionItem {
  id: string;
  title: string;
  description: string;
  category: 'exposure' | 'low_emission' | 'indoor_air' | 'community';
  points: number;
  estimatedExposureReduction: string;
  estimatedEmissionsAvoided: string;
  impactScopeNote: string;
  persona: PersonaId;
  adaptedForAqi: number;
}

export interface VoucherCatalogItem {
  id: string;
  title: string;
  partnerName: string;
  partnerUrl: string;
  costPts: number;
  category: 'mobility' | 'indoor_air' | 'protection' | 'eco_living';
  description: string;
}

export interface RedemptionRecord {
  id: string;
  voucherId: string;
  voucherTitle: string;
  partnerName: string;
  partnerUrl: string;
  costPts: number;
  code: string;
  redeemedAt: string;
  qrPayload: string;
}

export interface WalletSnapshot {
  clientId: string;
  balancePts: number;
  streakDays: number;
  completedMissionIds: string[];
  missions: MissionItem[];
  vouchers: VoucherCatalogItem[];
  redemptions: RedemptionRecord[];
  ssoToken: string;
  ssoPortalUrl: string;
  impactDisclosure: string;
}

export interface TriageResult {
  classification: string;
  urgency: 'Immediate' | 'Elevated' | 'Routine';
  likelySource: string;
  immediateActions: string[];
  escalationGuidance: string;
  source: 'gemini' | 'deterministic-fallback';
}

export interface CommunityObservation {
  id: string;
  category: ObservationCategory;
  locality: string;
  landmark: string;
  description: string;
  severity: ObservationSeverity;
  reportedAt: string;
  triage: TriageResult;
}

export interface CommunityChallenge {
  id: string;
  title: string;
  groupType: 'Apartment RWA' | 'School' | 'Workplace';
  locality: string;
  summary: string;
  participantsCount: number;
  targetParticipants: number;
  weeklyActionsLogged: number;
  joined: boolean;
  rewardPtsHint: number;
}

export interface DualTrackPoint {
  day: string;
  communityActions: number;
  stationUsAqi: number;
}

export type StoreFailure = {
  ok: false;
  status: number;
  error: string;
};

export type StoreResult<T extends Record<string, unknown>> =
  | ({ ok: true } & T)
  | StoreFailure;

