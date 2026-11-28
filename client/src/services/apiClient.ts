import type {
  AirContextPayload,
  CommunityChallenge,
  CommunityObservation,
  DualTrackPoint,
  MissionItem,
  ObservationCategory,
  ObservationSeverity,
  RedemptionRecord,
  WalletSnapshot,
} from '../types/cleanair';

const CLIENT_ID_KEY = 'cleanair_client_session_id';

export function getClientSessionId(): string {
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : Math.random().toString(36).slice(2, 14);
    const created = `ca_${randomPart}`;
    window.localStorage.setItem(CLIENT_ID_KEY, created);
    return created;
  } catch {
    return 'ca_ephemeral_session';
  }
}

export class ApiError extends Error {
  public readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function apiFetch<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Client-Id': getClientSessionId(),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options.signal,
  });

  const payload = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new ApiError(payload.error ?? `Request failed (${res.status})`, res.status);
  }
  return payload as T;
}

export async function fetchWallet(signal?: AbortSignal): Promise<WalletSnapshot> {
  return apiFetch<WalletSnapshot>('/api/rewards/wallet', { signal });
}

export async function postCompleteMission(
  missionId: string,
  signal?: AbortSignal
): Promise<{ creditedPts: number; wallet: WalletSnapshot }> {
  return apiFetch('/api/rewards/missions/complete', {
    method: 'POST',
    body: { missionId },
    signal,
  });
}

export async function postRedeemVoucher(
  voucherId: string,
  signal?: AbortSignal
): Promise<{ redemption: RedemptionRecord; wallet: WalletSnapshot }> {
  return apiFetch('/api/rewards/redeem', {
    method: 'POST',
    body: { voucherId },
    signal,
  });
}

export async function verifyVoucherCode(
  code: string,
  signal?: AbortSignal
): Promise<{
  valid: boolean;
  voucher?: {
    code: string;
    voucherId: string;
    voucherTitle: string;
    partnerName: string;
    costPts: number;
    redeemedAt: string;
  };
}> {
  return apiFetch(`/api/rewards/vouchers/${encodeURIComponent(code)}/verify`, { signal });
}

export async function postAiChat(
  body: {
    message: string;
    context: AirContextPayload;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  },
  signal?: AbortSignal
): Promise<{
  reply: string;
  tradeoffNote: string;
  impactNote: string;
  disclaimer: string;
  source: 'gemini' | 'deterministic-fallback';
  model: string;
  promptInjectionBlocked?: boolean;
}> {
  return apiFetch('/api/ai/chat', {
    method: 'POST',
    body,
    signal,
  });
}

export async function postAiMissions(
  context: AirContextPayload,
  signal?: AbortSignal
): Promise<{
  missions: MissionItem[];
  source: 'gemini' | 'deterministic-fallback';
  wallet: WalletSnapshot;
}> {
  return apiFetch('/api/ai/missions', {
    method: 'POST',
    body: { context },
    signal,
  });
}

export async function fetchCommunityData(signal?: AbortSignal): Promise<{
  observations: CommunityObservation[];
  challenges: CommunityChallenge[];
  dualTrack: {
    series: DualTrackPoint[];
    transparencyNote: string;
  };
}> {
  return apiFetch('/api/observations', { signal });
}

export async function postObservation(
  body: {
    category: ObservationCategory;
    locality: string;
    landmark: string;
    description: string;
    severity: ObservationSeverity;
    usAqi?: number;
  },
  signal?: AbortSignal
): Promise<{
  observation: CommunityObservation;
  observations: CommunityObservation[];
}> {
  return apiFetch('/api/observations', {
    method: 'POST',
    body,
    signal,
  });
}

export async function postToggleChallenge(
  challengeId: string,
  signal?: AbortSignal
): Promise<{ challenges: CommunityChallenge[] }> {
  return apiFetch('/api/challenges/toggle', {
    method: 'POST',
    body: { challengeId },
    signal,
  });
}
