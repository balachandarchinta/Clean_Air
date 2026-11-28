import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getClientSessionId } from '../services/apiClient';
import type { AirContextPayload } from '../types/cleanair';
import { useCleanAirAI } from './useCleanAirAI';

const SAMPLE_CONTEXT: AirContextPayload = {
  locality: 'Delhi NCR – Indirapuram',
  usAqi: 210,
  pm25: 155,
  pm10: 240,
  no2: 52,
  o3: 38,
  dominantPollutant: 'PM2.5',
  temperatureC: 18,
  humidityPct: 68,
  windKmh: 5,
  persona: 'family',
  isSimulated: false,
  safestWindowLabel: '13:00–16:00',
  peakSmogWindowLabel: '06:00–09:00',
};

describe('useCleanAirAI & Client Session ID Generation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('propagates up-to-date conversation history across turns without render-phase ref mutation', async () => {
    const receivedHistories: Array<Array<{ role: string; text: string }>> = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(String(init?.body ?? '{}')) as {
        message?: string;
        history?: Array<{ role: string; text: string }>;
      };
      receivedHistories.push(body.history ?? []);
      return new Response(
        JSON.stringify({
          reply: `Reply to: ${body.message ?? ''}`,
          tradeoffNote: 'Sample trade-off',
          impactNote: 'Sample impact note',
          disclaimer: 'Non-medical disclaimer',
          source: 'deterministic-fallback',
          model: 'deterministic-cleanair-rules-v1',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const { result } = renderHook(() => useCleanAirAI(SAMPLE_CONTEXT));

    await act(async () => {
      await result.current.sendMessage('Is it safe to walk?');
    });

    await act(async () => {
      await result.current.sendMessage('Best time to open windows?');
    });

    expect(result.current.messages).toHaveLength(5);
    expect(receivedHistories[0]?.length).toBe(1); // initial welcome message
    expect(receivedHistories[1]?.some((m) => m.text === 'Is it safe to walk?')).toBe(true);
    expect(receivedHistories[1]?.some((m) => m.text === 'Reply to: Is it safe to walk?')).toBe(
      true
    );
  });

  it('generates cryptographically strong session IDs using Web Crypto getRandomValues when randomUUID is absent', () => {
    const originalCrypto = globalThis.crypto;
    const mockGetRandomValues = vi.fn((arr: Uint8Array) => {
      for (let i = 0; i < arr.length; i += 1) {
        arr[i] = i + 16;
      }
      return arr;
    });

    Object.defineProperty(globalThis, 'crypto', {
      value: { getRandomValues: mockGetRandomValues },
      configurable: true,
    });

    try {
      const sessionId = getClientSessionId();
      expect(mockGetRandomValues).toHaveBeenCalledTimes(1);
      expect(sessionId).toBe('ca_1011121314151617');
      // Subsequent call returns persisted session ID without regenerating
      expect(getClientSessionId()).toBe('ca_1011121314151617');
    } finally {
      Object.defineProperty(globalThis, 'crypto', {
        value: originalCrypto,
        configurable: true,
      });
    }
  });

  it('falls back to offline local guidance on network error and bounds chat history to 50 messages', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Offline'));

    const { result } = renderHook(() => useCleanAirAI(SAMPLE_CONTEXT));

    for (let i = 0; i < 28; i += 1) {
      await act(async () => {
        await result.current.sendMessage(`Question ${i} about windows`);
      });
    }

    expect(result.current.messages).toHaveLength(50);
    expect(result.current.messages.at(-1)?.source).toBe('offline-local');
    expect(result.current.error).toMatch(/offline guidance/i);

    act(() => {
      result.current.clearHistory();
    });
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });
});
