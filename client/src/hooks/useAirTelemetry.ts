import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applySimulatedSmog,
  buildRegionalFallbackTelemetry,
  fetchAirTelemetry,
} from '../services/telemetryService';
import type { AirTelemetry, LocationState, PersonaId } from '../types/cleanair';
import {
  analyzeForecastWindows,
  buildIaqHacks,
  getAqiSeverityMeta,
} from '../utils/forecastAnalyzer';

export function useAirTelemetry(location: LocationState, persona: PersonaId) {
  const [rawTelemetry, setRawTelemetry] = useState<AirTelemetry>(() =>
    buildRegionalFallbackTelemetry(
      location.lat,
      location.lon,
      location.label,
      'Loading live telemetry…'
    )
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [isSmogSimulated, setIsSmogSimulated] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [refreshTick, setRefreshTick] = useState<number>(0);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    fetchAirTelemetry(location.lat, location.lon, location.label, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setRawTelemetry(data);
        setLoading(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setRawTelemetry(
          buildRegionalFallbackTelemetry(
            location.lat,
            location.lon,
            location.label,
            'Network request interrupted — displaying regional fallback telemetry.'
          )
        );
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [location.lat, location.lon, location.label, isOnline, refreshTick]);

  const toggleSimulateSmog = useCallback(() => {
    setIsSmogSimulated((prev) => !prev);
  }, []);

  const refreshTelemetry = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const telemetry = useMemo<AirTelemetry>(() => {
    const labeled: AirTelemetry = {
      ...rawTelemetry,
      locality: location.label,
    };
    return isSmogSimulated ? applySimulatedSmog(labeled) : labeled;
  }, [rawTelemetry, location.label, isSmogSimulated]);

  const forecastWindows = useMemo(
    () => analyzeForecastWindows(telemetry.hourly),
    [telemetry.hourly]
  );

  const severityMeta = useMemo(
    () => getAqiSeverityMeta(telemetry.usAqi, persona),
    [telemetry.usAqi, persona]
  );

  const iaqHacks = useMemo(
    () => buildIaqHacks(telemetry, persona, forecastWindows),
    [telemetry, persona, forecastWindows]
  );

  return {
    telemetry,
    loading,
    isOnline,
    isSmogSimulated,
    toggleSimulateSmog,
    refreshTelemetry,
    forecastWindows,
    severityMeta,
    iaqHacks,
  };
}
