import { Injectable } from '@nestjs/common';
import type { EventSeverity } from '@world-alert/shared';
import type { NormalizedIncomingEvent } from './usgs-source.service';

export const COINGECKO_MARKETS_URL =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana,ripple,cardano&price_change_percentage=24h';

export const BINANCE_FALLBACK_URL =
  'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22,%22SOLUSDT%22,%22XRPUSDT%22,%22ADAUSDT%22%5D';

interface CoinGeckoMarketItem {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  price_change_percentage_24h: number | null;
  last_updated?: string;
}

interface BinanceTickerItem {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  closeTime?: number;
}

const BINANCE_NAMES: Record<string, { ticker: string; name: string }> = {
  BTCUSDT: { ticker: 'BTC', name: 'Bitcoin' },
  ETHUSDT: { ticker: 'ETH', name: 'Ethereum' },
  SOLUSDT: { ticker: 'SOL', name: 'Solana' },
  XRPUSDT: { ticker: 'XRP', name: 'XRP' },
  ADAUSDT: { ticker: 'ADA', name: 'Cardano' },
};

@Injectable()
export class MarketsSourceService {
  async fetchLatestEvents(): Promise<NormalizedIncomingEvent[]> {
    try {
      return await this.fetchFromCoinGecko();
    } catch {
      return this.fetchFromBinanceFallback();
    }
  }

  private async fetchFromCoinGecko(): Promise<NormalizedIncomingEvent[]> {
    const response = await fetch(COINGECKO_MARKETS_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'WorldPulse/1.0',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`CoinGecko API returned HTTP ${response.status}`);
    }

    const items = (await response.json()) as CoinGeckoMarketItem[];
    if (!Array.isArray(items)) {
      throw new Error('Malformed CoinGecko response');
    }

    return items
      .map((item) => this.normalizeCoinGeckoItem(item))
      .filter((e): e is NormalizedIncomingEvent => e !== null);
  }

  private async fetchFromBinanceFallback(): Promise<NormalizedIncomingEvent[]> {
    const response = await fetch(BINANCE_FALLBACK_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'WorldPulse/1.0',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      throw new Error(`Binance fallback API returned HTTP ${response.status}`);
    }

    const items = (await response.json()) as BinanceTickerItem[];
    if (!Array.isArray(items)) {
      throw new Error('Malformed Binance response');
    }

    const hourBucket = this.hourBucket();
    return items
      .map((item): NormalizedIncomingEvent | null => {
        const meta = BINANCE_NAMES[item.symbol];
        if (!meta) return null;
        const pct = Number(Number(item.priceChangePercent).toFixed(2));
        const price = Number(Number(item.lastPrice).toFixed(2));
        if (Number.isNaN(pct) || Number.isNaN(price)) return null;

        const occurredAt = item.closeTime
          ? new Date(item.closeTime).toISOString()
          : new Date().toISOString();

        return this.buildMarketEvent(
          meta.ticker,
          meta.name,
          price,
          pct,
          `markets-${meta.ticker.toLowerCase()}-${hourBucket}`,
          `https://www.coingecko.com/en/coins/${meta.name.toLowerCase()}`,
          occurredAt,
        );
      })
      .filter((e): e is NormalizedIncomingEvent => e !== null);
  }

  normalizeCoinGeckoItem(item: CoinGeckoMarketItem): NormalizedIncomingEvent | null {
    if (!item?.symbol || typeof item.current_price !== 'number') return null;
    const pct =
      typeof item.price_change_percentage_24h === 'number' && !Number.isNaN(item.price_change_percentage_24h)
        ? Number(item.price_change_percentage_24h.toFixed(2))
        : 0;
    const price = Number(item.current_price.toFixed(2));
    const ticker = item.symbol.toUpperCase();
    const hourBucket = this.hourBucket();

    return this.buildMarketEvent(
      ticker,
      item.name,
      price,
      pct,
      `markets-${ticker.toLowerCase()}-${hourBucket}`,
      `https://www.coingecko.com/en/coins/${item.id}`,
      item.last_updated ?? new Date().toISOString(),
    );
  }

  private buildMarketEvent(
    ticker: string,
    name: string,
    price: number,
    percentChange: number,
    externalId: string,
    url: string,
    occurredAt: string,
  ): NormalizedIncomingEvent {
    const absPct = Math.abs(percentChange);
    const direction = percentChange >= 0 ? 'up' : 'down';
    const sign = percentChange > 0 ? '+' : '';
    const severity = this.classifySeverity(absPct);

    return {
      source: 'coingecko_markets',
      externalId,
      category: 'market_movement',
      severity,
      title: `${ticker} (${name}) ${direction} ${sign}${percentChange}% in 24h — $${price.toLocaleString('en-US')}`,
      summary: `Live global digital-asset market snapshot: ${name} (${ticker}) trading at $${price.toLocaleString('en-US')} USD (${sign}${percentChange}% 24h change).`,
      region: 'Global Markets',
      url,
      metrics: {
        ticker,
        percentChange,
        price,
      },
      tags: ['market', 'crypto', ticker, name.toLowerCase(), direction],
      occurredAt,
    };
  }

  private classifySeverity(absPercent: number): EventSeverity {
    if (absPercent >= 8) return 'critical';
    if (absPercent >= 5) return 'high';
    if (absPercent >= 2.5) return 'medium';
    return 'low';
  }

  private hourBucket(): string {
    return new Date().toISOString().slice(0, 13);
  }
}
