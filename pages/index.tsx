// pages/index.tsx
import { useEffect, useState, useCallback } from 'react';
import Head from 'next/head';

// ─── 타입 정의 ────────────────────────────────────────────
interface VixData {
  value: number;
  change: number;
  changePercent: number;
  isDemo?: boolean;
  isStale?: boolean;
}

interface FearGreedData {
  value: number;
  label: string;
  history: { date: string; value: number }[];
  isDemo?: boolean;
  isStale?: boolean;
}

// ─── 색상 헬퍼 ────────────────────────────────────────────
function getFearColor(v: number) {
  if (v <= 20) return { main: '#ff3b30', bg: 'rgba(255,59,48,0.12)', label: '극도의 공포' };
  if (v <= 40) return { main: '#ff9500', bg: 'rgba(255,149,0,0.12)', label: '공포' };
  if (v <= 60) return { main: '#ffd60a', bg: 'rgba(255,214,10,0.12)', label: '중립' };
  if (v <= 80) return { main: '#30d158', bg: 'rgba(48,209,88,0.12)', label: '탐욕' };
  return { main: '#00c7be', bg: 'rgba(0,199,190,0.12)', label: '극도의 탐욕' };
}

function getVixColor(v: number) {
  if (v < 15) return '#30d158';
  if (v < 20) return '#a3e635';
  if (v < 30) return '#ffd60a';
  if (v < 40) return '#ff9500';
  return '#ff3b30';
}

function getVixLabel(v: number) {
  if (v < 15) return '매우 안정';
  if (v < 20) return '안정';
  if (v < 30) return '보통';
  if (v < 40) return '변동성 높음';
  return '극도의 변동성';
}

// ─── 아크 게이지 ──────────────────────────────────────────
function ArcGauge({ value, max, color }: { value: number; max: number; color: string }) {
  const r = 78;
  const cx = 100, cy = 105;
  const startAngle = -210;
  const sweepAngle = 240;
  const pct = Math.min(Math.max(value / max, 0), 1);
  const toRad = (d: number) => (d * Math.PI) / 180;
  const arcX = (a: number) => cx + r * Math.cos(toRad(a));
  const arcY = (a: number) => cy + r * Math.sin(toRad(a));
  const describeArc = (start: number, end: number) => {
    const s = { x: arcX(start), y: arcY(start) };
    const e = { x: arcX(end), y: arcY(end) };
    const large = end - start > 180 ? 1 : 0;
    return `M ${s.x} ${s.y} A ${r} ${r} 0 ${large} 1 ${e.x} ${e.y}`;
  };
  const endAngle = startAngle + sweepAngle * pct;
  const nx = cx + (r - 8) * Math.cos(toRad(endAngle));
  const ny = cy + (r - 8) * Math.sin(toRad(endAngle));

  return (
    <svg viewBox="0 0 200 160" width="200" height="160">
      <path d={describeArc(startAngle, startAngle + sweepAngle)}
        fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="13" strokeLinecap="round" />
      {pct > 0.01 && (
        <path d={describeArc(startAngle, endAngle)}
          fill="none" stroke={color} strokeWidth="13" strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 8px ${color}88)`, transition: 'all 1s ease' }} />
      )}
      <line x1={cx} y1={cy} x2={nx} y2={ny}
        stroke={color} strokeWidth="3" strokeLinecap="round"
        style={{ filter: `drop-shadow(0 0 4px ${color})`, transition: 'all 1s ease' }} />
      <circle cx={cx} cy={cy} r="6" fill={color} style={{ filter: `drop-shadow(0 0 6px ${color})` }} />
      <circle cx={cx} cy={cy} r="3" fill="#0a0a14" />
    </svg>
  );
}

// ─── 미니 차트 ────────────────────────────────────────────
function MiniChart({ data, color }: { data: { date: string; value: number }[]; color: string }) {
  if (!data || data.length < 2) return null;
  const W = 300, H = 72;
  const vals = data.map(d => d.value);
  const min = Math.min(...vals) * 0.95;
  const max = Math.max(...vals) * 1.05;
  const toX = (i: number) => (i / (data.length - 1)) * (W - 20) + 10;
  const toY = (v: number) => H - ((v - min) / (max - min)) * (H - 16) - 8;
  const pts = data.map((d, i) => `${toX(i)},${toY(d.value)}`);
  const linePath = `M ${pts.join(' L ')}`;
  const fillPath = `M ${pts[0]} L ${pts.join(' L ')} L ${toX(data.length - 1)},${H} L ${toX(0)},${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block' }}>
      <defs>
        <linearGradient id={`g-${color.replace('#','')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={fillPath} fill={`url(#g-${color.replace('#','')})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((d, i) => i === data.length - 1 ? (
        <circle key={i} cx={toX(i)} cy={toY(d.value)} r="4" fill={color}
          style={{ filter: `drop-shadow(0 0 4px ${color})` }} />
      ) : null)}
    </svg>
  );
}

// ─── 메인 페이지 ──────────────────────────────────────────
export default function Home() {
  const [vix, setVix] = useState<VixData | null>(null);
  const [fg, setFg] = useState<FearGreedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  const [countdown, setCountdown] = useState(300);

  const fetchData = useCallback(async () => {
    try {
      const [vixRes, fgRes] = await Promise.all([
        fetch('/api/vix'),
        fetch('/api/fear-greed'),
      ]);
      const vixData = await vixRes.json();
      const fgData = await fgRes.json();
      setVix(vixData);
      setFg(fgData);
      setLastUpdate(new Date());
      setCountdown(300);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const dataInterval = setInterval(fetchData, 5 * 60 * 1000);
    return () => clearInterval(dataInterval);
  }, [fetchData]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown(c => c > 0 ? c - 1 : 300);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const fgColor = fg ? getFearColor(fg.value) : { main: '#888', bg: 'rgba(128,128,128,0.1)', label: '-' };
  const vixColor = vix ? getVixColor(vix.value) : '#888';

  return (
    <>
      <Head>
        <title>시장 공포탐욕 지수 | 실시간 대시보드</title>
        <meta name="description" content="VIX 지수와 공포탐욕지수를 실시간으로 확인하세요" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta property="og:title" content="시장 공포탐욕 지수 | 실시간 대시보드" />
        <meta property="og:description" content="VIX와 공포탐욕지수 실시간 확인" />
      </Head>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Pretendard:wght@400;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          background: #07070f;
          background-image:
            radial-gradient(ellipse 80% 50% at 50% -10%, rgba(100,40,220,0.18), transparent),
            radial-gradient(ellipse 50% 40% at 85% 85%, rgba(0,160,255,0.09), transparent);
          color: #e8e8f0;
          font-family: 'Pretendard', 'Apple SD Gothic Neo', sans-serif;
          min-height: 100vh;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeIn { from { opacity:0; transform: translateY(12px); } to { opacity:1; transform: translateY(0); } }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.3} }
        .card {
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.09);
          border-radius: 24px;
          padding: 28px 24px 22px;
          animation: fadeIn 0.6s ease both;
          transition: border-color 0.3s;
        }
        .card:hover { border-color: rgba(255,255,255,0.15); }
      `}</style>

      <div style={{ maxWidth: 920, margin: '0 auto', padding: '36px 16px 60px' }}>

        {/* ── 헤더 ── */}
        <div style={{ textAlign: 'center', marginBottom: 44 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            padding: '5px 16px', borderRadius: 999,
            border: '1px solid rgba(255,255,255,0.1)',
            background: 'rgba(255,255,255,0.04)',
            fontSize: 11, letterSpacing: 2, color: 'rgba(255,255,255,0.35)',
            textTransform: 'uppercase', marginBottom: 18,
          }}>
            <span style={{
              width: 6, height: 6, borderRadius: '50%', background: '#30d158',
              boxShadow: '0 0 6px #30d158', animation: 'blink 2s ease-in-out infinite',
              display: 'inline-block',
            }} />
            실시간 시장 센티멘트
          </div>
          <h1 style={{
            fontSize: 'clamp(26px, 5vw, 46px)', fontWeight: 800,
            letterSpacing: '-1px', lineHeight: 1.1, marginBottom: 12,
            background: 'linear-gradient(135deg, #fff 0%, rgba(255,255,255,0.45) 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
          }}>
            공포 & 탐욕 지수
          </h1>
          <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 13 }}>
            마지막 업데이트: {lastUpdate.toLocaleTimeString('ko-KR')} &nbsp;·&nbsp;
            다음 갱신까지 {Math.floor(countdown / 60)}:{String(countdown % 60).padStart(2, '0')}
          </p>
        </div>

        {/* ── 로딩 ── */}
        {loading && (
          <div style={{ textAlign: 'center', padding: 60 }}>
            <div style={{
              width: 40, height: 40, border: '3px solid rgba(255,255,255,0.1)',
              borderTop: '3px solid #7c3aed', borderRadius: '50%',
              animation: 'spin 0.8s linear infinite', margin: '0 auto 16px',
            }} />
            <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 13 }}>데이터 불러오는 중...</p>
          </div>
        )}

        {/* ── 카드 그리드 ── */}
        {!loading && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))',
            gap: 18, marginBottom: 20,
          }}>

            {/* 공포탐욕지수 카드 */}
            <div className="card" style={{ animationDelay: '0ms' }}>
              {/* 상단 글로우 라인 */}
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: 1, borderRadius: '24px 24px 0 0',
                background: `linear-gradient(90deg, transparent, ${fgColor.main}55, transparent)`,
              }} />

              <div style={{ fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 6 }}>
                CNN Fear &amp; Greed Index
              </div>

              {fg && (
                <>
                  {(fg.isDemo || fg.isStale) && (
                    <div style={{
                      fontSize: 11, color: '#ff9500', background: 'rgba(255,149,0,0.1)',
                      border: '1px solid rgba(255,149,0,0.2)', borderRadius: 8,
                      padding: '4px 10px', display: 'inline-block', marginBottom: 12,
                    }}>
                      {fg.isDemo ? '⚠ 데모 데이터 (API 키 미설정)' : '⚠ 캐시된 데이터'}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '8px 0 4px' }}>
                    <ArcGauge value={fg.value} max={100} color={fgColor.main} />
                    <div style={{
                      fontSize: 58, fontWeight: 800, lineHeight: 1,
                      color: fgColor.main, letterSpacing: '-2px',
                      textShadow: `0 0 30px ${fgColor.main}55`,
                      transition: 'all 0.8s ease',
                    }}>
                      {fg.value}
                    </div>
                    <div style={{
                      marginTop: 10, padding: '5px 18px', borderRadius: 999,
                      background: fgColor.bg, border: `1px solid ${fgColor.main}44`,
                      color: fgColor.main, fontSize: 14, fontWeight: 700,
                    }}>
                      {fg.label}
                    </div>
                  </div>

                  {/* 스케일 바 */}
                  <div style={{ margin: '20px 0 6px' }}>
                    <div style={{ display: 'flex', height: 4, borderRadius: 4, overflow: 'hidden', gap: 2 }}>
                      {['#ff3b30','#ff9500','#ffd60a','#30d158','#00c7be'].map((c, i) => (
                        <div key={i} style={{ flex: 1, background: c, opacity: 0.5, borderRadius: 4 }} />
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'rgba(255,255,255,0.2)', marginTop: 4 }}>
                      <span>극도공포</span><span>공포</span><span>중립</span><span>탐욕</span><span>극도탐욕</span>
                    </div>
                  </div>

                  {/* 7일 차트 */}
                  <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <div style={{ fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(255,255,255,0.2)', marginBottom: 8 }}>
                      7일 추이
                    </div>
                    <MiniChart data={fg.history} color={fgColor.main} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'rgba(255,255,255,0.18)', marginTop: 4, padding: '0 10px' }}>
                      {fg.history.map(d => <span key={d.date}>{d.date}</span>)}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* VIX 카드 */}
            <div className="card" style={{ animationDelay: '120ms', position: 'relative' }}>
              <div style={{
                position: 'absolute', top: 0, left: 0, right: 0, height: 1, borderRadius: '24px 24px 0 0',
                background: `linear-gradient(90deg, transparent, ${vixColor}55, transparent)`,
              }} />

              <div style={{ fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)', marginBottom: 6 }}>
                CBOE Volatility Index (VIX)
              </div>

              {vix && (
                <>
                  {(vix.isDemo || vix.isStale) && (
                    <div style={{
                      fontSize: 11, color: '#ff9500', background: 'rgba(255,149,0,0.1)',
                      border: '1px solid rgba(255,149,0,0.2)', borderRadius: 8,
                      padding: '4px 10px', display: 'inline-block', marginBottom: 12,
                    }}>
                      {vix.isDemo ? '⚠ 데모 데이터 (API 키 미설정)' : '⚠ 캐시된 데이터'}
                    </div>
                  )}

                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '8px 0 4px' }}>
                    <ArcGauge value={Math.min(vix.value, 50)} max={50} color={vixColor} />
                    <div style={{
                      fontSize: 58, fontWeight: 800, lineHeight: 1,
                      color: vixColor, letterSpacing: '-2px',
                      textShadow: `0 0 30px ${vixColor}55`,
                      transition: 'all 0.8s ease',
                    }}>
                      {vix.value.toFixed(1)}
                    </div>
                    <div style={{
                      marginTop: 10, padding: '5px 18px', borderRadius: 999,
                      background: `${vixColor}18`, border: `1px solid ${vixColor}44`,
                      color: vixColor, fontSize: 14, fontWeight: 700,
                    }}>
                      {getVixLabel(vix.value)}
                    </div>
                  </div>

                  {/* 변동 */}
                  <div style={{ textAlign: 'center', marginTop: 10, fontSize: 13, color: 'rgba(255,255,255,0.35)' }}>
                    전일 대비&nbsp;
                    <span style={{ color: vix.change >= 0 ? '#ff3b30' : '#30d158', fontWeight: 700 }}>
                      {vix.change >= 0 ? '+' : ''}{vix.change.toFixed(2)}
                      ({vix.changePercent >= 0 ? '+' : ''}{vix.changePercent.toFixed(2)}%)
                    </span>
                  </div>

                  {/* VIX 기준 설명 */}
                  <div style={{ margin: '20px 0 6px' }}>
                    <div style={{ display: 'flex', height: 4, borderRadius: 4, overflow: 'hidden', gap: 2 }}>
                      {['#30d158','#a3e635','#ffd60a','#ff9500','#ff3b30'].map((c, i) => (
                        <div key={i} style={{ flex: 1, background: c, opacity: 0.5, borderRadius: 4 }} />
                      ))}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 9, color: 'rgba(255,255,255,0.2)', marginTop: 4 }}>
                      <span>{'<15 안정'}</span><span>15</span><span>20</span><span>30</span><span>{'>40 위험'}</span>
                    </div>
                  </div>

                  {/* VIX 해설 박스 */}
                  <div style={{
                    marginTop: 18, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.06)',
                  }}>
                    <div style={{ fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: 'rgba(255,255,255,0.2)', marginBottom: 10 }}>
                      VIX 해석 가이드
                    </div>
                    {[
                      { range: '< 15', desc: '시장 안정, 저변동성', color: '#30d158' },
                      { range: '15 – 20', desc: '정상 범위', color: '#a3e635' },
                      { range: '20 – 30', desc: '불확실성 증가', color: '#ffd60a' },
                      { range: '30 – 40', desc: '높은 공포, 주의 필요', color: '#ff9500' },
                      { range: '> 40', desc: '시장 패닉 상태', color: '#ff3b30' },
                    ].map(item => (
                      <div key={item.range} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                        <span style={{ fontSize: 12, color: item.color, fontWeight: 600, minWidth: 60 }}>{item.range}</span>
                        <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>{item.desc}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* ── 하단 설명 ── */}
        {!loading && (
          <div style={{
            background: 'rgba(255,255,255,0.03)',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 16, padding: '16px 20px',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexWrap: 'wrap', gap: 12,
          }}>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)', lineHeight: 1.6 }}>
              📊 공포탐욕지수: alternative.me &nbsp;|&nbsp; VIX: Twelve Data<br />
              ⚠ 본 사이트는 투자 조언을 제공하지 않습니다. 참고용으로만 사용하세요.
            </div>
            <button
              onClick={fetchData}
              style={{
                padding: '8px 20px', borderRadius: 10,
                border: '1px solid rgba(255,255,255,0.12)',
                background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.65)',
                fontSize: 13, cursor: 'pointer', fontFamily: 'inherit',
                transition: 'all 0.2s',
              }}
              onMouseOver={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
              onMouseOut={e => (e.currentTarget.style.background = 'rgba(255,255,255,0.06)')}
            >
              ↻ 지금 새로고침
            </button>
          </div>
        )}
      </div>
    </>
  );
}
