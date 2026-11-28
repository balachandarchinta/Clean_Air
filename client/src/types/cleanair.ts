export type PersonaId = 'family' | 'commuter' | 'student' | 'workplace';

export type DominantPollutant = 'PM2.5' | 'PM10' | 'NO2' | 'O3';

export type DataSourceMode = 'live' | 'cached' | 'offline-fallback' | 'simulated';

export type ActiveTab = 'today' | 'guide' | 'missions' | 'community';

export type ObservationCategory =
  | 'waste_burning'
  | 'construction_dust'
  | 'traffic_exhaust'
  | 'industrial_smoke'
  | 'generator_fumes';

export type ObservationSeverity = 'low' | 'moderate' | 'high';

export interface PresetLocality {
  id: string;
  label: string;
  city: string;
  neighborhood: string;
  lat: number;
  lon: number;
  baselineAqi: number;
  baselinePm25: number;
  baselinePm10: number;
  baselineNo2: number;
  baselineO3: number;
  baselineTempC: number;
  baselineHumidityPct: number;
  baselineWindKmh: number;
}

export interface LocationState {
  mode: 'preset' | 'gps';
  presetId: string;
  label: string;
  neighborhood: string;
  city: string;
  lat: number;
  lon: number;
  accuracyMeters: number | null;
  gpsStatus: 'idle' | 'locating' | 'locked' | 'denied' | 'unavailable' | 'error';
  gpsMessage: string | null;
  geocodeSource: 'preset' | 'nominatim' | 'cached' | 'fallback';
}

export interface HourlyAqiPoint {
  isoTime: string;
  hourLabel: string;
  usAqi: number;
  pm25: number;
}

export interface AirTelemetry {
  locality: string;
  lat: number;
  lon: number;
  usAqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  o3: number;
  dominantPollutant: DominantPollutant;
  temperatureC: number;
  humidityPct: number;
  windKmh: number;
  hourly: HourlyAqiPoint[];
  fetchedAt: string;
  source: DataSourceMode;
  isSimulated: boolean;
  staleNote?: string;
}

export interface ForecastWindowSummary {
  safestStartIdx: number;
  safestEndIdx: number;
  safestLabel: string;
  safestAvgAqi: number;
  peakStartIdx: number;
  peakEndIdx: number;
  peakLabel: string;
  peakAvgAqi: number;
}

export interface IaqHackCard {
  id: string;
  title: string;
  timingBadge: string;
  actionSummary: string;
  costLabel: string;
  estimatedExposureReduction: string;
  estimatedEmissionsAvoided: string;
  assumptionsNote: string;
}

export interface AirContextPayload {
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

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  tradeoffNote?: string;
  impactNote?: string;
  disclaimer?: string;
  source?: 'gemini' | 'deterministic-fallback' | 'offline-local';
  timestamp: string;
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

export interface MissionCompleteResponse {
  creditedPts: number;
  wallet: WalletSnapshot;
}

export interface RedeemVoucherResponse {
  redemption: RedemptionRecord;
  wallet: WalletSnapshot;
}

export interface VerifiedVoucherDetails {
  code: string;
  voucherId: string;
  voucherTitle: string;
  partnerName: string;
  costPts: number;
  redeemedAt: string;
}

export interface VoucherVerificationResponse {
  valid: boolean;
  voucher?: VerifiedVoucherDetails;
}

export interface AiChatApiResponse {
  reply: string;
  tradeoffNote: string;
  impactNote: string;
  disclaimer: string;
  source: 'gemini' | 'deterministic-fallback';
  model: string;
  promptInjectionBlocked?: boolean;
}

export interface AiMissionsApiResponse {
  missions: MissionItem[];
  source: 'gemini' | 'deterministic-fallback';
  wallet: WalletSnapshot;
}

export interface CommunityDataResponse {
  observations: CommunityObservation[];
  challenges: CommunityChallenge[];
  dualTrack: {
    series: DualTrackPoint[];
    transparencyNote: string;
  };
}

export interface ObservationCreateResponse {
  observation: CommunityObservation;
  observations: CommunityObservation[];
}

export interface ToggleChallengeResponse {
  challenges: CommunityChallenge[];
}

export interface ReverseGeocodeResult {
  label: string;
  neighborhood: string;
  city: string;
  source: 'nominatim' | 'cached' | 'fallback';
}

