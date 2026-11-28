import type {
  AiChatApiResponse,
  AiMissionsApiResponse,
  AirContextPayload,
  CommunityDataResponse,
  MissionCompleteResponse,
  ObservationCategory,
  ObservationCreateResponse,
  ObservationSeverity,
  RedeemVoucherResponse,
  ToggleChallengeResponse,
  VoucherVerificationResponse,
  WalletSnapshot,
} from '../types/cleanair';

const CLIENT_ID_KEY = 'cleanair_client_session_id';

function generateClientRandomHex(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return 'ephemeral_session';
}

export function getClientSessionId(): string {
  try {
    const existing = window.localStorage.getItem(CLIENT_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const created = `ca_${generateClientRandomHex()}`;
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

function extractApiErrorMessage(payload: unknown, status: number): string {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'error' in payload &&
    typeof (payload as Record<string, unknown>).error === 'string'
  ) {
    return (payload as { error: string }).error;
  }
  return `Request failed (${status})`;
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

  const payload: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(extractApiErrorMessage(payload, res.status), res.status);
  }
  return payload as T;
}

export async function fetchWallet(signal?: AbortSignal): Promise<WalletSnapshot> {
  return apiFetch<WalletSnapshot>('/api/rewards/wallet', { signal });
}

export async function postCompleteMission(
  missionId: string,
  signal?: AbortSignal
): Promise<MissionCompleteResponse> {
  return apiFetch<MissionCompleteResponse>('/api/rewards/missions/complete', {
    method: 'POST',
    body: { missionId },
    signal,
  });
}

export async function postRedeemVoucher(
  voucherId: string,
  signal?: AbortSignal
): Promise<RedeemVoucherResponse> {
  return apiFetch<RedeemVoucherResponse>('/api/rewards/redeem', {
    method: 'POST',
    body: { voucherId },
    signal,
  });
}

export async function verifyVoucherCode(
  code: string,
  signal?: AbortSignal
): Promise<VoucherVerificationResponse> {
  return apiFetch<VoucherVerificationResponse>(
    `/api/rewards/vouchers/${encodeURIComponent(code)}/verify`,
    { signal }
  );
}

export async function postAiChat(
  body: {
    message: string;
    context: AirContextPayload;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  },
  signal?: AbortSignal
): Promise<AiChatApiResponse> {
  return apiFetch<AiChatApiResponse>('/api/ai/chat', {
    method: 'POST',
    body,
    signal,
  });
}

export async function postAiMissions(
  context: AirContextPayload,
  signal?: AbortSignal
): Promise<AiMissionsApiResponse> {
  return apiFetch<AiMissionsApiResponse>('/api/ai/missions', {
    method: 'POST',
    body: { context },
    signal,
  });
}

export async function fetchCommunityData(signal?: AbortSignal): Promise<CommunityDataResponse> {
  return apiFetch<CommunityDataResponse>('/api/observations', { signal });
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
): Promise<ObservationCreateResponse> {
  return apiFetch<ObservationCreateResponse>('/api/observations', {
    method: 'POST',
    body,
    signal,
  });
}

export async function postToggleChallenge(
  challengeId: string,
  signal?: AbortSignal
): Promise<ToggleChallengeResponse> {
  return apiFetch<ToggleChallengeResponse>('/api/challenges/toggle', {
    method: 'POST',
    body: { challengeId },
    signal,
  });
}
