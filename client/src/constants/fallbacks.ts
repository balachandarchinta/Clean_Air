import type { DualTrackPoint, WalletSnapshot } from '../types/cleanair';

export const FALLBACK_WALLET: WalletSnapshot = {
  clientId: 'offline-session',
  balancePts: 340,
  streakDays: 4,
  completedMissionIds: [],
  missions: [],
  vouchers: [
    {
      id: 'metro-ev-pass',
      title: 'Metro/EV Pass',
      partnerName: 'CityTransit Metro & EV Mobility',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/metro-ev-pass',
      costPts: 150,
      category: 'mobility',
      description: '₹150 top-up credit for urban Metro rail or shared EV feeder shuttles.',
    },
    {
      id: 'indoor-plant',
      title: 'Indoor Air-Purifying Plant',
      partnerName: 'GreenLeaf Urban Nursery',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/greenleaf-nursery',
      costPts: 250,
      category: 'indoor_air',
      description: 'Potted Snake Plant or Areca Palm voucher for low-maintenance indoor greenery.',
    },
    {
      id: 'n95-family-pack',
      title: 'N95 Family Mask Pack',
      partnerName: 'BreatheSafe India',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/breathesafe-n95',
      costPts: 300,
      category: 'protection',
      description: 'BIS-certified N95/FFP2 5-pack in adult and child sizes for severe smog days.',
    },
    {
      id: 'hepa-voucher-250',
      title: '₹250 HEPA Filter & Monitor Voucher',
      partnerName: 'PureHome Air Labs',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/purehome-hepa',
      costPts: 340,
      category: 'indoor_air',
      description:
        '₹250 instant partner discount on true-HEPA H13 replacement filters or PM2.5 monitors.',
    },
    {
      id: 'eco-grocer-card',
      title: 'Zero-Waste Eco-Grocer Card',
      partnerName: 'EarthBasket Refill Co-op',
      partnerUrl: 'https://rewards.cleanair-action.org/partners/earthbasket-refill',
      costPts: 500,
      category: 'eco_living',
      description: '₹500 refill-station and low-packaging local produce partner gift card.',
    },
  ],
  redemptions: [],
  ssoToken: '',
  ssoPortalUrl: 'https://rewards.cleanair-action.org/redeem?pts=340',
  impactDisclosure:
    'Eco-Rewards points recognize verified daily participation and low-emission habits, separate from city-wide ambient AQI.',
};

export const FALLBACK_DUAL_TRACK: DualTrackPoint[] = [
  { day: 'Mon', communityActions: 120, stationUsAqi: 188 },
  { day: 'Tue', communityActions: 156, stationUsAqi: 212 },
  { day: 'Wed', communityActions: 184, stationUsAqi: 195 },
  { day: 'Thu', communityActions: 210, stationUsAqi: 244 },
  { day: 'Fri', communityActions: 248, stationUsAqi: 229 },
  { day: 'Sat', communityActions: 276, stationUsAqi: 174 },
  { day: 'Sun', communityActions: 312, stationUsAqi: 198 },
];

export const DEFAULT_TRANSPARENCY_NOTE =
  'Community Participation measures verified local actions logged by members. Independently Measured Station AQI reflects regional weather, wind inversion, and city-wide emissions—rising participation does NOT imply causality over ambient AQI.';
