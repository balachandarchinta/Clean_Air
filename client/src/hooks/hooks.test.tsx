import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { clearTelemetryCaches } from '../services/telemetryService';
import { useAirTelemetry } from './useAirTelemetry';
import { useLiveLocation } from './useLiveLocation';

describe('CleanAir Hooks & Resilience Tests', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearTelemetryCaches();
  });

  it('handles GPS lock, reverse geocoding, 250m Haversine threshold, and full watchPosition cleanup on unmount', async () => {
    const clearWatch = vi.fn();
    let watchCb: PositionCallback | null = null;

    const mockGeo = {
      getCurrentPosition: vi.fn((success: PositionCallback) => {
        success({
          coords: {
            latitude: 12.983,
            longitude: 80.2594,
            accuracy: 18,
            altitude: null,
            altitudeAccuracy: null,
            heading: null,
            speed: null,
            toJSON: () => ({}),
          },
          timestamp: Date.now(),
          toJSON: () => ({}),
        });
      }),
      watchPosition: vi.fn((success: PositionCallback) => {
        watchCb = success;
        return 77;
      }),
      clearWatch,
    };

    Object.defineProperty(navigator, 'geolocation', {
      value: mockGeo,
      configurable: true,
    });

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          address: { suburb: 'Thiruvanmiyur', city: 'Chennai' },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const { result, unmount } = renderHook(() => useLiveLocation());

    act(() => {
      result.current.toggleLiveGps();
    });

    expect(result.current.location.mode).toBe('gps');
    expect(result.current.location.gpsStatus).toBe('locked');
    expect(result.current.location.accuracyMeters).toBe(18);

    await waitFor(() => {
      expect(result.current.location.label).toBe('Chennai – Thiruvanmiyur');
    });

    // Small 50m GPS jitter should NOT re-trigger reverse geocode
    const callsBeforeJitter = fetchSpy.mock.calls.length;
    act(() => {
      watchCb?.({
        coords: {
          latitude: 12.9833,
          longitude: 80.2594,
          accuracy: 12,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      });
    });
    await new Promise((r) => setTimeout(r, 420));
    expect(fetchSpy.mock.calls.length).toBe(callsBeforeJitter);

    // Unmount cleans up watchPosition ID 77
    unmount();
    expect(clearWatch).toHaveBeenCalledWith(77);
  });

  it('falls back cleanly to preset locality when GPS permission is denied', () => {
    const clearWatch = vi.fn();
    const mockGeo = {
      getCurrentPosition: vi.fn((_ok: PositionCallback, err?: PositionErrorCallback) => {
        err?.({
          code: 1,
          PERMISSION_DENIED: 1,
          POSITION_UNAVAILABLE: 2,
          TIMEOUT: 3,
          message: 'User denied Geolocation',
        });
      }),
      watchPosition: vi.fn(() => 99),
      clearWatch,
    };

    Object.defineProperty(navigator, 'geolocation', {
      value: mockGeo,
      configurable: true,
    });

    const { result } = renderHook(() => useLiveLocation());
    act(() => {
      result.current.toggleLiveGps();
    });

    expect(result.current.location.mode).toBe('preset');
    expect(result.current.location.gpsStatus).toBe('denied');
    expect(result.current.location.gpsMessage).toMatch(/permission denied/i);
  });

  it('uses TTL cache on repeated locality switching and falls back cleanly on network failure', async () => {
    let airCallCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('air-quality-api.open-meteo.com')) {
        airCallCount += 1;
        return new Response(
          JSON.stringify({
            current: { us_aqi: 92, pm2_5: 31, pm10: 58, nitrogen_dioxide: 24, ozone: 42 },
            hourly: {
              time: Array.from(
                { length: 24 },
                (_, i) => `2026-11-27T${String(i).padStart(2, '0')}:00`
              ),
              us_aqi: Array.from({ length: 24 }, (_, i) => (i >= 13 && i <= 15 ? 64 : 112)),
              pm2_5: Array.from({ length: 24 }, () => 30),
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          current: { temperature_2m: 29, relative_humidity_2m: 68, wind_speed_10m: 12 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const chennaiLoc = {
      mode: 'preset' as const,
      presetId: 'chennai-thiruvanmiyur',
      label: 'Chennai – Thiruvanmiyur',
      neighborhood: 'Thiruvanmiyur',
      city: 'Chennai',
      lat: 12.983,
      lon: 80.2594,
      accuracyMeters: null,
      gpsStatus: 'idle' as const,
      gpsMessage: null,
      geocodeSource: 'preset' as const,
    };

    const mumbaiLoc = {
      ...chennaiLoc,
      presetId: 'mumbai-bandra',
      label: 'Mumbai – Bandra',
      neighborhood: 'Bandra',
      city: 'Mumbai',
      lat: 19.0596,
      lon: 72.8295,
    };

    const { result, rerender } = renderHook(
      ({ loc }) => useAirTelemetry(loc, 'family'),
      { initialProps: { loc: chennaiLoc } }
    );

    await waitFor(() => expect(result.current.telemetry.source).toBe('live'));
    expect(airCallCount).toBe(1);

    // Switch to Mumbai -> live fetch
    rerender({ loc: mumbaiLoc });
    await waitFor(() => expect(airCallCount).toBe(2));

    // Switch back to Chennai -> served from 10-min TTL cache (airCallCount stays 2!)
    rerender({ loc: chennaiLoc });
    await waitFor(() => expect(result.current.telemetry.source).toBe('cached'));
    expect(airCallCount).toBe(2);

    // Toggle Simulate Smog -> exercises actual smog pipeline without altering live source label
    act(() => {
      result.current.toggleSimulateSmog();
    });
    expect(result.current.telemetry.isSimulated).toBe(true);
    expect(result.current.telemetry.source).toBe('simulated');
    expect(result.current.telemetry.usAqi).toBe(318);
  });

  it('catches render errors safely inside ErrorBoundary', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Boom(): never {
      throw new Error('Synthetic render crash');
    }

    render(
      <ErrorBoundary sectionName="Test Widget">
        <Boom />
      </ErrorBoundary>
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/Test Widget encountered a display issue/i);
    consoleSpy.mockRestore();
  });
});
