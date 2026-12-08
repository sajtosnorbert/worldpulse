const feeds = [
  ['BBC_WORLD_RSS', 'https://feeds.bbci.co.uk/news/world/rss.xml'],
  ['COINGECKO_MARKETS', 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=bitcoin,ethereum,solana,ripple,cardano&price_change_percentage=24h'],
  ['BINANCE_24H', 'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22,%22ETHUSDT%22,%22SOLUSDT%22%5D'],
  ['FRANKFURTER_FX', 'https://api.frankfurter.app/latest?from=USD&to=EUR,GBP,JPY,CHF'],
];

async function run() {
  for (const [name, url] of feeds) {
    const t0 = Date.now();
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'WorldPulse/1.0' },
        signal: AbortSignal.timeout(8000),
      });
      const txt = await res.text();
      console.log(
        `${name}: HTTP ${res.status} (${Date.now() - t0}ms, ${txt.length} bytes) -> ${txt.slice(0, 140).replace(/\s+/g, ' ')}`,
      );
    } catch (err) {
      console.log(`${name}: ERROR (${Date.now() - t0}ms) -> ${err.message}`);
    }
  }
}

run();
