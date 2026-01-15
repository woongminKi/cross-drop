# CrossDrop

서로 다른 OS(iOS, Android, Windows, macOS) 간에 AirDrop처럼 쉽고 빠르게 파일을 전송하는 크로스 플랫폼 앱입니다.

## 프로젝트 구조

```
crossdrop/
├── frontend/          # React 웹 프론트엔드
├── backend/           # Node.js 백엔드 (Signaling 서버)
├── shared/            # 공유 타입 정의
└── CrossDrop-PRD.md   # 제품 요구사항 문서
```

## 빠른 시작

### 1. 의존성 설치

```bash
# 백엔드
cd backend && npm install

# 프론트엔드
cd frontend && npm install
```

### 2. 개발 서버 실행

```bash
# 터미널 1: 백엔드
cd backend && npm run dev

# 터미널 2: 프론트엔드
cd frontend && npm run dev
```

- 프론트엔드: http://localhost:3000
- 백엔드: http://localhost:4000

## 기술 스택

| 영역 | 기술 |
|------|------|
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express, Socket.IO, TypeScript |
| P2P 통신 | WebRTC |
| 상태 관리 | Zustand |

## 주요 기능

### Phase 1 (MVP) - 웹
- [x] 기기 발견 (같은 네트워크)
- [x] QR 코드 연결
- [x] WebRTC P2P 파일 전송
- [x] 전송 진행률 표시
- [x] 수신 확인 모달

### Phase 2 - 네이티브 앱 (예정)
- [ ] Flutter iOS/Android 앱
- [ ] Flutter Desktop (Windows, macOS)
- [ ] 백그라운드 수신
- [ ] 푸시 알림

### Phase 3 - 고급 기능 (예정)
- [ ] 서버 중계 모드 (다른 네트워크)
- [ ] 전송 히스토리
- [ ] 클립보드 공유

## 개발 로드맵

자세한 내용은 [CrossDrop-PRD.md](./CrossDrop-PRD.md)를 참조하세요.

## 라이선스

MIT
