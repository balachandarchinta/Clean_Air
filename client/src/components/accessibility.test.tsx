import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import type { CommunityChallenge, WalletSnapshot } from '../types/cleanair';
import {
  analyzeForecastWindows,
  buildIaqHacks,
  getAqiSeverityMeta,
} from '../utils/forecastAnalyzer';
import { buildRegionalFallbackTelemetry } from '../utils/telemetryFallback';
import { RewardsPortalModal } from './RewardsPortalModal';
import { TodayDashboard } from './TodayDashboard';
import { ChallengeGrid } from './community/ChallengeGrid';

const MOCK_WALLET: WalletSnapshot = {
  clientId: 'a11y_tester',
  balancePts: 370,
  streakDays: 3,
  completedMissionIds: [],
  missions: [],
  vouchers: [
    {
      id: 'metro-pass',
      title: 'Metro Transit Pass',
      partnerName: 'City Metro',
      partnerUrl: 'https://example.org/metro',
      costPts: 150,
      category: 'mobility',
      description: 'Transit pass for low-emission commuting.',
    },
    {
      id: 'hepa-voucher',
      title: 'HEPA Filter Credit',
      partnerName: 'PureHome Air Labs',
      partnerUrl: 'https://example.org/hepa',
      costPts: 340,
      category: 'indoor_air',
      description: 'Discount on replacement HEPA filter.',
    },
    {
      id: 'eco-grocer',
      title: 'Eco Grocer Card',
      partnerName: 'GreenMart',
      partnerUrl: 'https://example.org/grocer',
      costPts: 500,
      category: 'eco_living',
      description: 'Requires 500 points.',
    },
  ],
  redemptions: [],
  ssoToken: 'mock.token',
  ssoPortalUrl: 'https://rewards.cleanair-action.org/redeem?pts=370&sso=mock.token',
  impactDisclosure: 'Personal participation points are separate from city-wide AQI.',
};

function ModalTestHarness() {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open Eco-Rewards
      </button>
      <button type="button">Background Action</button>
      <RewardsPortalModal
        open={open}
        wallet={MOCK_WALLET}
        serverSynced={true}
        redeemingVoucherId={null}
        statusMessage={null}
        errorMessage={null}
        onClose={() => setOpen(false)}
        onRedeemVoucher={async () => null}
        onVerifyCode={async () => ({ valid: false })}
      />
    </div>
  );
}

describe('Phase 3 accessibility regressions', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('traps focus in RewardsPortalModal, wraps Tab/Shift+Tab, blocks background focus, and restores focus on Escape', async () => {
    const user = userEvent.setup();
    render(<ModalTestHarness />);

    const triggerBtn = screen.getByRole('button', { name: 'Open Eco-Rewards' });
    const backgroundBtn = screen.getByRole('button', { name: 'Background Action' });

    await user.click(triggerBtn);

    const closeBtn = screen.getByRole('button', { name: 'Close Eco-Rewards Portal' });
    const firstRedeemBtn = screen.getByTestId('redeem-voucher-metro-pass');
    const lastRedeemBtn = screen.getByTestId('redeem-voucher-hepa-voucher');
    const disabledRedeemBtn = screen.getByTestId('redeem-voucher-eco-grocer');

    expect(disabledRedeemBtn).toBeDisabled();
    expect(closeBtn).toHaveFocus();

    // Forward Tab cycles through enabled modal controls and wraps back to Close
    await user.tab();
    expect(firstRedeemBtn).toHaveFocus();

    await user.tab();
    expect(lastRedeemBtn).toHaveFocus();

    await user.tab();
    expect(closeBtn).toHaveFocus();

    // Shift+Tab from first control wraps to last enabled control inside modal
    await user.tab({ shift: true });
    expect(lastRedeemBtn).toHaveFocus();

    // Attempting to move focus to a background element redirects focus back inside the modal
    backgroundBtn.focus();
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
    expect(backgroundBtn).not.toHaveFocus();

    // Escape closes the modal and restores focus to the original trigger button
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(triggerBtn).toHaveFocus();
  });

  it('respects reduced-motion preference on TodayDashboard loading indicator while keeping standard spinner', () => {
    const telemetry = buildRegionalFallbackTelemetry(28.6139, 77.209);
    const severityMeta = getAqiSeverityMeta(telemetry.usAqi, 'family');
    const forecastWindows = analyzeForecastWindows(telemetry.hourly);
    const iaqHacks = buildIaqHacks(telemetry, 'family', forecastWindows);

    const { rerender } = render(
      <TodayDashboard
        telemetry={telemetry}
        loading={false}
        severityMeta={severityMeta}
        forecastWindows={forecastWindows}
        iaqHacks={iaqHacks}
        onRefresh={() => undefined}
      />
    );

    const refreshBtn = screen.getByRole('button', { name: 'Refresh air quality telemetry' });
    const icon = refreshBtn.querySelector('svg');
    expect(refreshBtn).toBeEnabled();
    expect(icon).not.toBeNull();
    expect(icon).not.toHaveClass('animate-spin');

    rerender(
      <TodayDashboard
        telemetry={telemetry}
        loading={true}
        severityMeta={severityMeta}
        forecastWindows={forecastWindows}
        iaqHacks={iaqHacks}
        onRefresh={() => undefined}
      />
    );

    expect(refreshBtn).toBeDisabled();
    expect(icon).toHaveClass('animate-spin');
    expect(icon).toHaveClass('motion-reduce:animate-none');
  });

  it('exposes accessible progressbar role, labels, and clamped numeric values in ChallengeGrid', () => {
    const challenges: CommunityChallenge[] = [
      {
        id: 'school-no-idling',
        title: 'School Zone No-Idling Pledge',
        groupType: 'School',
        locality: 'Delhi – Dwarka',
        summary: 'Switch off engines at school gates.',
        participantsCount: 142,
        targetParticipants: 200,
        weeklyActionsLogged: 410,
        joined: false,
        rewardPtsHint: 30,
      },
      {
        id: 'rwa-dust-watch',
        title: 'Apartment Rooftop Dust Watch',
        groupType: 'Apartment RWA',
        locality: 'Bengaluru – Indiranagar',
        summary: 'Coordinate wet-mopping and misting.',
        participantsCount: 120,
        targetParticipants: 100,
        weeklyActionsLogged: 265,
        joined: true,
        rewardPtsHint: 25,
      },
    ];

    render(
      <ChallengeGrid
        challenges={challenges}
        togglingId={null}
        onToggleChallenge={async () => undefined}
      />
    );

    const schoolProgress = screen.getByRole('progressbar', {
      name: 'School Zone No-Idling Pledge participation progress',
    });
    expect(schoolProgress).toHaveAttribute('aria-valuemin', '0');
    expect(schoolProgress).toHaveAttribute('aria-valuemax', '200');
    expect(schoolProgress).toHaveAttribute('aria-valuenow', '142');
    expect(schoolProgress).toHaveAttribute(
      'aria-valuetext',
      '142 of 200 participants joined (71%)'
    );

    const rwaProgress = screen.getByRole('progressbar', {
      name: 'Apartment Rooftop Dust Watch participation progress',
    });
    expect(rwaProgress).toHaveAttribute('aria-valuemin', '0');
    expect(rwaProgress).toHaveAttribute('aria-valuemax', '100');
    expect(rwaProgress).toHaveAttribute('aria-valuenow', '100');
    expect(rwaProgress).toHaveAttribute('aria-valuetext', '120 of 100 participants joined (100%)');
  });

  it('supports ArrowRight, ArrowLeft, Home, End, roving tabindex, and click activation on primary tabs in App', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline in test'));
    const user = userEvent.setup();
    render(<App />);

    const tablist = screen.getByRole('tablist');
    expect(tablist).toHaveAttribute('aria-orientation', 'horizontal');

    const todayTab = screen.getByRole('tab', { name: 'Today' });
    const guideTab = screen.getByRole('tab', { name: 'AI Guide' });
    const missionsTab = screen.getByRole('tab', { name: 'Missions' });
    const communityTab = screen.getByRole('tab', { name: 'Community' });

    // Initial roving tabindex: only active tab is in the tab order
    expect(todayTab).toHaveAttribute('aria-selected', 'true');
    expect(todayTab).toHaveAttribute('tabindex', '0');
    expect(guideTab).toHaveAttribute('tabindex', '-1');
    expect(missionsTab).toHaveAttribute('tabindex', '-1');
    expect(communityTab).toHaveAttribute('tabindex', '-1');

    // ArrowRight moves focus and activates AI Guide
    todayTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(guideTab).toHaveFocus();
    expect(guideTab).toHaveAttribute('aria-selected', 'true');
    expect(guideTab).toHaveAttribute('tabindex', '0');
    expect(todayTab).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel', { name: 'AI Guide' })).toBeInTheDocument();

    // End jumps to Community
    await user.keyboard('{End}');
    expect(communityTab).toHaveFocus();
    expect(communityTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Community' })).toBeInTheDocument();

    // ArrowRight wraps from last tab to first tab (Today)
    await user.keyboard('{ArrowRight}');
    expect(todayTab).toHaveFocus();
    expect(todayTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Today' })).toBeInTheDocument();

    // ArrowLeft wraps from first tab to last tab (Community)
    await user.keyboard('{ArrowLeft}');
    expect(communityTab).toHaveFocus();
    expect(communityTab).toHaveAttribute('aria-selected', 'true');

    // Home returns to first tab (Today)
    await user.keyboard('{Home}');
    expect(todayTab).toHaveFocus();
    expect(todayTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel', { name: 'Today' })).toBeInTheDocument();

    // Standard click activation continues working alongside keyboard navigation
    await user.click(missionsTab);
    expect(missionsTab).toHaveAttribute('aria-selected', 'true');
    expect(missionsTab).toHaveAttribute('tabindex', '0');
    expect(todayTab).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('tabpanel', { name: 'Missions' })).toBeInTheDocument();
  });
});
