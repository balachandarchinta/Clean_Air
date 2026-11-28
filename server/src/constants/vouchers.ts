import type { VoucherCatalogItem } from '../types.js';

export const INITIAL_POINTS = 340;

export const REWARDS_IMPACT_DISCLOSURE =
  'Eco-Rewards points recognize verified daily participation and low-emission habits. Points are distinct from—and do not imply changes to—city-wide ambient AQI.';

export const VOUCHER_CATALOG: readonly VoucherCatalogItem[] = [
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
];
