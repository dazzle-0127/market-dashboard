// pages/api/vix.ts
let cache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_DURATION = 5 * 60 * 1000;

export default async function handler(req: any, res: any) {
  const now = Date.now();
  if (cache.data && now - cache.timestamp < CACHE_DURATION) {
    return res.status(200).json(cache.data);
  }
  try {
    const response = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/%5EVIX?interval=1d&range=7d',
      { headers: { 'User-Agent': 'Mozilla/5.0' } }
    );
    const raw = await response.json();
    const meta = raw?.chart?.result?.[0]?.meta;
    if (!meta) throw new Error('데이터 없음');
    const currentPrice = meta.regularMarketPrice;
    const previousClose = meta.chartPreviousClose || meta.previousClose;
    const change = currentPrice - previousClose;
    const data = {
      value: parseFloat(currentPrice.toFixed(2)),
      change: parseFloat(change.toFixed(2)),
      changePercent: parseFloat(((change / previousClose) * 100).toFixed(2)),
      isDemo: false,
    };
    cache = { data, timestamp: now };
    return res.status(200).json(data);
  } catch (error) {
    if (cache.data) return res.status(200).json({ ...cache.data, isStale: true });
    return res.status(200).json({ value: 19.4, change: -0.8, changePercent: -3.96, isDemo: true });
  }
}
