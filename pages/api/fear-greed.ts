// pages/api/fear-greed.ts
// 공포탐욕지수를 alternative.me에서 가져와서 1시간 캐싱 (하루에 몇 번 안 바뀜)

let cache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_DURATION = 60 * 60 * 1000; // 1시간

const CLASSIFICATIONS: Record<string, string> = {
  'Extreme Fear': '극도의 공포',
  'Fear': '공포',
  'Neutral': '중립',
  'Greed': '탐욕',
  'Extreme Greed': '극도의 탐욕',
};

export default async function handler(req: any, res: any) {
  const now = Date.now();

  if (cache.data && now - cache.timestamp < CACHE_DURATION) {
    return res.status(200).json(cache.data);
  }

  try {
    const response = await fetch(
      'https://api.alternative.me/fng/?limit=7&format=json'
    );
    const raw = await response.json();

    if (!raw.data || raw.data.length === 0) {
      throw new Error('No data');
    }

    const latest = raw.data[0];
    const history = raw.data.reverse().map((d: any) => ({
      date: new Date(parseInt(d.timestamp) * 1000).toLocaleDateString('ko-KR', {
        month: '2-digit',
        day: '2-digit',
      }),
      value: parseInt(d.value),
    }));

    const data = {
      value: parseInt(latest.value),
      label: CLASSIFICATIONS[latest.value_classification] || latest.value_classification,
      history,
      isDemo: false,
    };

    cache = { data, timestamp: now };
    return res.status(200).json(data);
  } catch (error) {
    console.error('Fear & Greed API error:', error);
    if (cache.data) {
      return res.status(200).json({ ...cache.data, isStale: true });
    }
    // 데모 데이터
    return res.status(200).json({
      value: 38,
      label: '공포',
      history: [
        { date: '02/17', value: 22 },
        { date: '02/18', value: 18 },
        { date: '02/19', value: 25 },
        { date: '02/20', value: 30 },
        { date: '02/21', value: 27 },
        { date: '02/22', value: 33 },
        { date: '02/23', value: 38 },
      ],
      isDemo: true,
    });
  }
}
