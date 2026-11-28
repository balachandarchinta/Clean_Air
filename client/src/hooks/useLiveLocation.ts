import { useCallback, useEffect, useRef, useState } from 'react';
import { reverseGeocodeCoords } from '../services/telemetryService';
import type { LocationState, PresetLocality } from '../types/cleanair';
import { DEFAULT_PRESET, haversineMeters, PRESET_LOCALITIES } from '../utils/geo';

const GPS_DISTANCE_THRESHOLD_METERS = 250;
const GEOCODE_DEBOUNCE_MS = 350;

function presetToLocation(preset: PresetLocality): LocationState {
  return {
    mode: 'preset',
    presetId: preset.id,
    label: preset.label,
    neighborhood: preset.neighborhood,
    city: preset.city,
    lat: preset.lat,
    lon: preset.lon,
    accuracyMeters: null,
    gpsStatus: 'idle',
    gpsMessage: null,
    geocodeSource: 'preset',
  };
}

export function useLiveLocation() {
  const [location, setLocation] = useState<LocationState>(() =>
    presetToLocation(DEFAULT_PRESET)
  );

  const watchIdRef = useRef<number | null>(null);
  const geocodeTimerRef = useRef<number | null>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const lastAcceptedCoordsRef = useRef<{ lat: number; lon: number } | null>(null);
  const mountedRef = useRef(true);

  const cleanupWatchAndTimers = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (geocodeTimerRef.current !== null) {
      window.clearTimeout(geocodeTimerRef.current);
      geocodeTimerRef.current = null;
    }
    if (geocodeAbortRef.current) {
      geocodeAbortRef.current.abort();
      geocodeAbortRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cleanupWatchAndTimers();
    };
  }, [cleanupWatchAndTimers]);

  const scheduleReverseGeocode = useCallback((lat: number, lon: number) => {
    if (geocodeTimerRef.current !== null) {
      window.clearTimeout(geocodeTimerRef.current);
    }
    if (geocodeAbortRef.current) {
      geocodeAbortRef.current.abort();
    }

    geocodeTimerRef.current = window.setTimeout(() => {
      const controller = new AbortController();
      geocodeAbortRef.current = controller;

      reverseGeocodeCoords(lat, lon, controller.signal)
        .then((geo) => {
          if (!mountedRef.current || controller.signal.aborted) return;
          setLocation((prev) =>
            prev.mode === 'gps'
              ? {
                  ...prev,
                  label: geo.label,
                  neighborhood: geo.neighborhood,
                  city: geo.city,
                  geocodeSource: geo.source,
                }
              : prev
          );
        })
        .catch(() => {
          // Aborted or cancelled during switch/unmount
        });
    }, GEOCODE_DEBOUNCE_MS);
  }, []);

  const handlePositionSuccess = useCallback(
    (pos: GeolocationPosition, forceUpdate = false) => {
      if (!mountedRef.current) return;
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const accuracy = Math.round(pos.coords.accuracy);

      const previous = lastAcceptedCoordsRef.current;
      if (
        !forceUpdate &&
        previous &&
        haversineMeters(previous.lat, previous.lon, lat, lon) <= GPS_DISTANCE_THRESHOLD_METERS
      ) {
        // Ignore sub-250m GPS drift; only refresh accuracy readout
        setLocation((prev) =>
          prev.mode === 'gps' ? { ...prev, accuracyMeters: accuracy } : prev
        );
        return;
      }

      lastAcceptedCoordsRef.current = { lat, lon };
      setLocation((prev) => ({
        ...prev,
        mode: 'gps',
        lat,
        lon,
        accuracyMeters: accuracy,
        gpsStatus: 'locked',
        gpsMessage: null,
      }));

      scheduleReverseGeocode(lat, lon);
    },
    [scheduleReverseGeocode]
  );

  const handlePositionError = useCallback(
    (err: GeolocationPositionError) => {
      if (!mountedRef.current) return;
      cleanupWatchAndTimers();
      lastAcceptedCoordsRef.current = null;

      const isDenied = err.code === err.PERMISSION_DENIED;
      const fallbackPreset =
        PRESET_LOCALITIES.find((p) => p.id === location.presetId) ?? DEFAULT_PRESET;

      setLocation({
        ...presetToLocation(fallbackPreset),
        gpsStatus: isDenied ? 'denied' : 'error',
        gpsMessage: isDenied
          ? 'GPS permission denied — using preset locality. You can switch localities anytime.'
          : 'Unable to acquire GPS fix — switched smoothly to preset locality.',
      });
    },
    [cleanupWatchAndTimers, location.presetId]
  );

  const selectPreset = useCallback(
    (presetId: string) => {
      cleanupWatchAndTimers();
      lastAcceptedCoordsRef.current = null;
      const found = PRESET_LOCALITIES.find((p) => p.id === presetId) ?? DEFAULT_PRESET;
      setLocation(presetToLocation(found));
    },
    [cleanupWatchAndTimers]
  );

  const toggleLiveGps = useCallback(() => {
    if (location.mode === 'gps' || location.gpsStatus === 'locating') {
      cleanupWatchAndTimers();
      lastAcceptedCoordsRef.current = null;
      const fallback =
        PRESET_LOCALITIES.find((p) => p.id === location.presetId) ?? DEFAULT_PRESET;
      setLocation(presetToLocation(fallback));
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocation((prev) => ({
        ...prev,
        mode: 'preset',
        gpsStatus: 'unavailable',
        gpsMessage: 'Browser geolocation is unavailable — using preset locality.',
      }));
      return;
    }

    cleanupWatchAndTimers();
    lastAcceptedCoordsRef.current = null;

    setLocation((prev) => ({
      ...prev,
      gpsStatus: 'locating',
      gpsMessage: 'Acquiring live GPS fix…',
    }));

    const geoOptions: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 8000,
      maximumAge: 30_000,
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => handlePositionSuccess(pos, true),
      handlePositionError,
      geoOptions
    );

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => handlePositionSuccess(pos, false),
      handlePositionError,
      geoOptions
    );
  }, [
    cleanupWatchAndTimers,
    handlePositionError,
    handlePositionSuccess,
    location.gpsStatus,
    location.mode,
    location.presetId,
  ]);

  return {
    location,
    presets: PRESET_LOCALITIES,
    selectPreset,
    toggleLiveGps,
  };
}
