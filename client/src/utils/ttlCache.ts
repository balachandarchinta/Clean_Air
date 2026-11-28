interface CacheEntry<T> {
  value: T;
  expiresAt: number;
  storedAt: number;
}

/**
 * Bounded in-memory TTL cache with LRU-style touch and capacity eviction.
 * Default: 10-minute TTL, max 50 entries.
 */
export class TtlCache<T> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;

  constructor(ttlMs = 10 * 60 * 1000, maxEntries = 50) {
    this.ttlMs = ttlMs;
    this.maxEntries = maxEntries;
  }

  public get(key: string, now = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;

    if (now >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh insertion order for LRU behavior
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  public set(key: string, value: T, now = Date.now()): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    }

    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      } else {
        break;
      }
    }

    this.store.set(key, {
      value,
      storedAt: now,
      expiresAt: now + this.ttlMs,
    });
  }

  public has(key: string, now = Date.now()): boolean {
    return this.get(key, now) !== undefined;
  }

  public size(): number {
    return this.store.size;
  }

  public clear(): void {
    this.store.clear();
  }
}

/**
 * Rounds lat/lon coordinates to a stable grid (default 3 decimal places ≈ 110 m)
 * so tiny GPS jitter reuses cached telemetry & reverse-geocoding responses.
 */
export function roundCoordKey(lat: number, lon: number, decimals = 3): string {
  return `${lat.toFixed(decimals)},${lon.toFixed(decimals)}`;
}
