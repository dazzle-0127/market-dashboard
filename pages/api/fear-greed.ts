// pages/api/fear-greed.ts
// CNN 주식시장 공포탐욕지수 (feargreedmeter.com 경유)

let cache: { data: any; timestamp: number } = { data: null, timestamp: 0 };
const CACHE_DURATION = 60 * 60 * 1000; // 1시간 캐시

function getKoreanLabel(value: number): string {
  if (value <= 20) return '극도의 공포';
  if (value <= 40) return '공포';
  if (value <= 60) return '중립';
  if (value <= 80) return '탐욕';
  return '극도의 탐욕';
}

export default async function handler(req: any, res: any) {
  const now = Date.now();

  if (cache.data && now - cache.timestamp < CACHE_DURATION) {
    return res.status(200).json(cache.data);
  }

  try {
    // CNN Fear & Greed 데이터를 제공하는 공개 엔드포인트
    const response = await fetch(
      'https://production.dataviz.cnn.io/index/fearandgreed/graphdata',
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://www.cnn.com/',
          'Origin': 'https://www.cnn.com',
        },
      }
    );

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const raw = await response.json();
    const current = raw?.fear_and_greed;

    if (!current) throw new Error('데이터 없음');

    const value = Math.round(parseFloat(current.score));

    // 7일 히스토리
    const historyRaw = raw?.fear_and_greed_historical?.data || [];
    const history = historyRaw.slice(-7).map((d: any) => ({
      date: new Date(d.x).toLocaleDateString('ko-KR', {
        month: '2-digit',
        day: '2-digit',
      }),
      value: Math.round(parseFloat(d.y)),
    }));

    const data = {
      value,
      label: getKoreanLabel(value),
      history: history.length > 0 ? history : generateFallbackHistory(value),
      isDemo: false,
    };

    cache = { data, timestamp: now };
    return res.status(200).json(data);

  } catch (error) {
    console.error('Fear & Greed API 오류:', error);
    if (cache.data) return res.status(200).json({ ...cache.data, isStale: true });

    // 폴백 데모 데이터
    const fallbackValue = 43;
    return res.status(200).json({
      value: fallbackValue,
      label: getKoreanLabel(fallbackValue),
      history: generateFallbackHistory(fallbackValue),
      isDemo: true,
    });
  }
}

function generateFallbackHistory(current: number) {
  return [
    { date: '02/17', value: current - 8 },
    { date: '02/18', value: current - 12 },
    { date: '02/19', value: current - 6 },
    { date: '02/20', value: current - 3 },
    { date: '02/21', value: current - 7 },
    { date: '02/22', value: current - 2 },
    { date: '02/23', value: current },
  ];
}
