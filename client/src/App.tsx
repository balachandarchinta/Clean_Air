import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Bot, CheckSquare, Sun, Users } from 'lucide-react';
import { AiGuidePanel } from './components/AiGuidePanel';
import { CommunityPanel } from './components/CommunityPanel';
import { ContextHeader } from './components/ContextHeader';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MissionsPanel } from './components/MissionsPanel';
import { RewardsPortalModal } from './components/RewardsPortalModal';
import { TodayDashboard } from './components/TodayDashboard';
import { useAirTelemetry } from './hooks/useAirTelemetry';
import { useCleanAirAI } from './hooks/useCleanAirAI';
import { useLiveLocation } from './hooks/useLiveLocation';
import { useRewardsWallet } from './hooks/useRewardsWallet';
import type { ActiveTab, AirContextPayload, PersonaId } from './types/cleanair';

const NAV_TABS: ReadonlyArray<{ id: ActiveTab; label: string; icon: typeof Sun }> = [
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'guide', label: 'AI Guide', icon: Bot },
  { id: 'missions', label: 'Missions', icon: CheckSquare },
  { id: 'community', label: 'Community', icon: Users },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [persona, setPersona] = useState<PersonaId>('family');
  const [rewardsModalOpen, setRewardsModalOpen] = useState<boolean>(false);

  const { location, presets, selectPreset, toggleLiveGps } = useLiveLocation();
  const {
    telemetry,
    loading: telemetryLoading,
    isOnline,
    isSmogSimulated,
    toggleSimulateSmog,
    refreshTelemetry,
    forecastWindows,
    severityMeta,
    iaqHacks,
  } = useAirTelemetry(location, persona);

  const aiContext = useMemo<AirContextPayload>(
    () => ({
      locality: telemetry.locality,
      usAqi: telemetry.usAqi,
      pm25: telemetry.pm25,
      pm10: telemetry.pm10,
      no2: telemetry.no2,
      o3: telemetry.o3,
      dominantPollutant: telemetry.dominantPollutant,
      temperatureC: telemetry.temperatureC,
      humidityPct: telemetry.humidityPct,
      windKmh: telemetry.windKmh,
      persona,
      isSimulated: telemetry.isSimulated,
      safestWindowLabel: forecastWindows.safestLabel,
      peakSmogWindowLabel: forecastWindows.peakLabel,
    }),
    [telemetry, persona, forecastWindows.safestLabel, forecastWindows.peakLabel]
  );

  const aiGuide = useCleanAirAI(aiContext);
  const rewards = useRewardsWallet();

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const handleOpenRewards = useCallback(() => setRewardsModalOpen(true), []);
  const handleCloseRewards = useCallback(() => setRewardsModalOpen(false), []);
  const handleTabKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      let nextIndex: number | null = null;
      if (event.key === 'ArrowRight') {
        nextIndex = (currentIndex + 1) % NAV_TABS.length;
      } else if (event.key === 'ArrowLeft') {
        nextIndex = (currentIndex - 1 + NAV_TABS.length) % NAV_TABS.length;
      } else if (event.key === 'Home') {
        nextIndex = 0;
      } else if (event.key === 'End') {
        nextIndex = NAV_TABS.length - 1;
      }

      if (nextIndex === null) return;
      const nextTab = NAV_TABS[nextIndex];
      if (!nextTab) return;

      event.preventDefault();
      setActiveTab(nextTab.id);
      tabRefs.current[nextIndex]?.focus();
    },
    []
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-emerald-700 focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to main content
      </a>

      <ErrorBoundary sectionName="Context Header">
        <ContextHeader
          location={location}
          presets={presets}
          persona={persona}
          balancePts={rewards.wallet.balancePts}
          isSmogSimulated={isSmogSimulated}
          isOnline={isOnline}
          telemetry={telemetry}
          severityMeta={severityMeta}
          forecastWindows={forecastWindows}
          onSelectPreset={selectPreset}
          onToggleLiveGps={toggleLiveGps}
          onSelectPersona={setPersona}
          onToggleSimulateSmog={toggleSimulateSmog}
          onOpenRewards={handleOpenRewards}
          onNavigateTab={setActiveTab}
        />
      </ErrorBoundary>

      {/* Primary Tab Navigation */}
      <nav
        aria-label="Primary CleanAir sections"
        className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm"
      >
        <div
          className="mx-auto grid max-w-5xl grid-cols-4 gap-1 px-2 py-2 sm:px-6"
          role="tablist"
          aria-orientation="horizontal"
        >
          {NAV_TABS.map((tab, index) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                aria-controls={`panel-${tab.id}`}
                data-testid={`nav-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-bold transition motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 sm:flex-row sm:gap-2 sm:text-sm ${
                  active
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Main Content Area */}
      <main id="main-content" className="mx-auto w-full max-w-5xl flex-1 px-3 py-5 sm:px-6">
        {activeTab === 'today' && (
          <div id="panel-today" role="tabpanel" aria-labelledby="tab-today">
            <ErrorBoundary sectionName="Today Dashboard">
              <TodayDashboard
                telemetry={telemetry}
                loading={telemetryLoading}
                severityMeta={severityMeta}
                forecastWindows={forecastWindows}
                iaqHacks={iaqHacks}
                onRefresh={refreshTelemetry}
              />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'guide' && (
          <div id="panel-guide" role="tabpanel" aria-labelledby="tab-guide">
            <ErrorBoundary sectionName="AI Action Assistant">
              <AiGuidePanel
                context={aiContext}
                messages={aiGuide.messages}
                sending={aiGuide.sending}
                error={aiGuide.error}
                onSendMessage={aiGuide.sendMessage}
                onClearHistory={aiGuide.clearHistory}
              />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'missions' && (
          <div id="panel-missions" role="tabpanel" aria-labelledby="tab-missions">
            <ErrorBoundary sectionName="Daily Missions">
              <MissionsPanel
                wallet={rewards.wallet}
                context={aiContext}
                serverSynced={rewards.serverSynced}
                busyMissionId={rewards.busyMissionId}
                adaptingMissions={rewards.adaptingMissions}
                statusMessage={rewards.statusMessage}
                errorMessage={rewards.errorMessage}
                onCompleteMission={rewards.completeMission}
                onAdaptMissions={rewards.adaptMissions}
                onOpenRewards={handleOpenRewards}
              />
            </ErrorBoundary>
          </div>
        )}

        {activeTab === 'community' && (
          <div id="panel-community" role="tabpanel" aria-labelledby="tab-community">
            <ErrorBoundary sectionName="Community Actions">
              <CommunityPanel locality={telemetry.locality} usAqi={telemetry.usAqi} />
            </ErrorBoundary>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white px-4 py-4 text-center text-xs text-slate-600">
        <div className="mx-auto max-w-5xl space-y-1">
          <p className="font-semibold text-slate-800">
            CleanAir – AI-Powered Clean Air Action Companion
          </p>
          <p>
            Telemetry sourced from Open-Meteo &amp; OpenStreetMap Nominatim with offline fallback.
            Personal exposure estimates and Eco-Rewards points are distinct from city-wide ambient
            AQI trends.
          </p>
        </div>
      </footer>

      <ErrorBoundary sectionName="Eco-Rewards Portal">
        <RewardsPortalModal
          open={rewardsModalOpen}
          wallet={rewards.wallet}
          serverSynced={rewards.serverSynced}
          redeemingVoucherId={rewards.redeemingVoucherId}
          statusMessage={rewards.statusMessage}
          errorMessage={rewards.errorMessage}
          onClose={handleCloseRewards}
          onRedeemVoucher={rewards.redeemVoucher}
          onVerifyCode={rewards.checkVoucherCode}
        />
      </ErrorBoundary>
    </div>
  );
}
