import { describe, expect, it } from 'vitest';
import {
  applySimulatedSmog,
  buildRegionalFallbackTelemetry,
} from '../services/telemetryService';
import { analyzeForecastWindows } from './forecastAnalyzer';
import { haversineMeters, PRESET_LOCALITIES } from './geo';
import { isSafeExternalUrl, sanitizeText } from './sanitize';
import { roundCoordKey, TtlCache } from './ttlCache';

describe('CleanAir Client Utilities', () => {
  it('enforces TTL expiration and bounded 50-entry eviction in TtlCache', () => {
    const cache = new TtlCache<number>(1000, 3);
    cache.set('a', 1, 100);
    cache.set('b', 2, 100);
    cache.set('c', 3, 100);
    expect(cache.size()).toBe(3);

    // Touch 'a' so 'b' becomes oldest
    expect(cache.get('a', 200)).toBe(1);
    cache.set('d', 4, 250);
    expect(cache.size()).toBe(3);
    expect(cache.get('b', 300)).toBeUndefined();
    expect(cache.get('a', 300)).toBe(1);

    // Expired entry returns undefined
    expect(cache.get('a', 1200)).toBeUndefined();
    expect(roundCoordKey(12.98304, 80.25941)).toBe('12.983,80.259');
  });

  it('computes accurate Haversine distances and includes all 4 Indian preset localities', () => {
    expect(PRESET_LOCALITIES).toHaveLength(4);
    expect(haversineMeters(28.6415, 77.3714, 28.6415, 77.3714)).toBeCloseTo(0, 2);

    // ~111m north (below 250m threshold)
    const smallMove = haversineMeters(28.6415, 77.3714, 28.6425, 77.3714);
    expect(smallMove).toBeGreaterThan(90);
    expect(smallMove).toBeLessThan(150);

    // ~1.1km north (above 250m threshold)
    const largeMove = haversineMeters(28.6415, 77.3714, 28.6515, 77.3714);
    expect(largeMove).toBeGreaterThan(1000);
  });

  it('strips HTML/script/XSS payloads and validates safe HTTPS URLs', () => {
    const dirty = '<script>alert("xss")</script><img src=x onerror=evil()> Smoke near road';
    expect(sanitizeText(dirty)).toBe('Smoke near road');
    expect(sanitizeText('javascript:alert(1) test')).toBe('alert(1) test');

    expect(isSafeExternalUrl('https://rewards.cleanair-action.org/partners/hepa')).toBe(true);
    expect(isSafeExternalUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeExternalUrl('http://insecure.example.com')).toBe(false);
  });

  it('identifies safest ventilation window and peak smog window accurately', () => {
    const hourly = Array.from({ length: 24 }, (_, hr) => ({
      isoTime: `2026-11-27T${String(hr).padStart(2, '0')}:00:00Z`,
      hourLabel: `${String(hr).padStart(2, '0')}:00`,
      usAqi: hr >= 6 && hr <= 8 ? 310 : hr >= 13 && hr <= 15 ? 85 : 160,
      pm25: hr >= 6 && hr <= 8 ? 250 : 45,
    }));

    const windows = analyzeForecastWindows(hourly);
    expect(windows.safestLabel).toBe('13:00–16:00');
    expect(windows.safestAvgAqi).toBe(85);
    expect(windows.peakLabel).toBe('06:00–09:00');
    expect(windows.peakAvgAqi).toBe(310);
  });

  it('tags simulated smog distinctly from live telemetry', () => {
    const base = buildRegionalFallbackTelemetry(28.6415, 77.3714, 'Delhi NCR – Indirapuram');
    expect(base.source).toBe('offline-fallback');
    expect(base.isSimulated).toBe(false);

    const sim = applySimulatedSmog(base);
    expect(sim.isSimulated).toBe(true);
    expect(sim.source).toBe('simulated');
    expect(sim.usAqi).toBeGreaterThanOrEqual(300);
    expect(sim.staleNote).toMatch(/not live/i);
  });
});
