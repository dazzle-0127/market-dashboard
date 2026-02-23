# 📊 시장 공포탐욕 지수 대시보드

VIX 지수와 공포탐욕지수를 실시간으로 보여주는 대시보드입니다.

## 포함된 파일 목록

```
dashboard/
├── pages/
│   ├── index.tsx          ← 메인 대시보드 화면
│   ├── _app.tsx           ← 앱 설정
│   └── api/
│       ├── vix.ts         ← VIX 데이터 API
│       └── fear-greed.ts  ← 공포탐욕지수 API
├── .env.example           ← API 키 설정 예시
├── .gitignore             ← 보안 파일 제외 목록
├── next.config.js
├── package.json
└── tsconfig.json
```

## 데이터 출처

- **공포탐욕지수**: alternative.me (무료, API 키 불필요)
- **VIX**: Twelve Data (무료 플랜, API 키 필요)
