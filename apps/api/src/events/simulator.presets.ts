import { EventCategory, EventMetrics, EventSeverity } from '../common/types/domain.types';

export interface SimulatorPreset {
  id: string;
  label: string;
  category: EventCategory;
  severity: EventSeverity;
  title: string;
  summary: string;
  region: string;
  url: string;
  metrics: EventMetrics;
  tags: string[];
}

export const SIMULATOR_PRESETS: SimulatorPreset[] = [
  {
    id: 'quake-japan-m68',
    label: 'M 6.8 Earthquake + Tsunami Watch (Japan)',
    category: 'natural_disaster',
    severity: 'critical',
    title: 'M 6.8 - 64 km ESE of Sendai, Japan (Tsunami Watch)',
    summary:
      'Shallow offshore earthquake detected along the Japan Trench. Coastal tsunami watch issued for Miyagi and Fukushima prefectures.',
    region: 'Japan',
    url: 'https://earthquake.usgs.gov/earthquakes/map/',
    metrics: { magnitude: 6.8, depthKm: 18.2, tsunami: true, latitude: 38.1, longitude: 141.6 },
    tags: ['earthquake', 'tsunami', 'pacific', 'japan'],
  },
  {
    id: 'market-fed-rate-shock',
    label: 'S&P 500 Drops -4.8% on Surprise Rate Hike',
    category: 'market_movement',
    severity: 'high',
    title: 'S&P 500 falls -4.8% after surprise emergency central bank rate statement',
    summary:
      'Equity futures and Treasury yields saw sharp repricing across US and European desks following unexpected Fed policy guidance.',
    region: 'United States / Global Markets',
    url: 'https://finance.example.com/markets/sp500-rate-shock',
    metrics: { ticker: 'SPX', percentChange: -4.8, price: 5412.5 },
    tags: ['S&P', 'Fed', 'rate', 'equities', 'volatility'],
  },
  {
    id: 'market-btc-surge',
    label: 'BTC Surges +7.4% on ETF Inflow Record',
    category: 'market_movement',
    severity: 'high',
    title: 'BTC rallies +7.4% within 45 minutes on record institutional ETF inflows',
    summary:
      'Spot liquidity thinned across major exchanges as Bitcoin crossed key resistance levels with elevated derivatives volume.',
    region: 'Global Crypto Markets',
    url: 'https://finance.example.com/markets/btc-etf-inflows',
    metrics: { ticker: 'BTC', percentChange: 7.4, price: 108450 },
    tags: ['BTC', 'crypto', 'ETF', 'liquidity'],
  },
  {
    id: 'news-port-strike',
    label: 'Breaking News: Major European Port Outage',
    category: 'breaking_news',
    severity: 'high',
    title: 'Emergency supply chain disruption as Rotterdam container terminal halts operations',
    summary:
      'An automated crane software outage has halted vessel offloading across Europe’s largest port, causing immediate freight delays.',
    region: 'Europe / Netherlands',
    url: 'https://news.example.com/breaking/rotterdam-port-outage',
    metrics: {},
    tags: ['breaking', 'supply chain', 'outage', 'logistics', 'emergency'],
  },
];
