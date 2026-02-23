// pages/api/vix.ts
// VIX 데이터를 Twelve Data에서 가져와서 5분간 캐싱합니다

let cache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_DURATION = 5 * 60 * 1000; // 5분

export default async function handler(req: any, res: any) {
  const now = Date.now();

  // 캐시가 유효하면 캐시된 데이터 반환
  if (cache.data && now - cache.timestamp < CACHE_DURATION) {
    return res.status(200).json(cache.data);
  }

  try {
    const apiKey = process.env.TWELVE_API_KEY;

    if (!apiKey) {
      // API 키가 없으면 데모 데이터 반환
      const demoData = {
        value: 19.4,
        change: -0.8,
        changePercent: -3.96,
        isDemo: true,
      };
      return res.status(200).json(demoData);
    }

    const response = await fetch(
      `https://api.twelvedata.com/quote?symbol=VIX&apikey=${apiKey}`
    );
    const raw = await response.json();

    if (raw.status === 'error') {
      throw new Error(raw.message);
    }

    const data = {
      value: parseFloat(raw.close),
      change: parseFloat(raw.change),
      changePercent: parseFloat(raw.percent_change),
      isDemo: false,
    };

    cache = { data, timestamp: now };
    return res.status(200).json(data);
  } catch (error) {
    console.error('VIX API error:', error);
    // 에러 시 마지막 캐시 or 데모 데이터
    if (cache.data) {
      return res.status(200).json({ ...cache.data, isStale: true });
    }
    return res.status(200).json({
      value: 19.4,
      change: -0.8,
      changePercent: -3.96,
      isDemo: true,
    });
  }
}
