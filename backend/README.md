# CrossDrop Backend

크로스 플랫폼 파일 전송 앱의 백엔드 서버입니다.
WebRTC Signaling 서버 및 기기 관리 기능을 제공합니다.

## 기술 스택

- **Node.js** + **TypeScript**
- **Express** - HTTP 서버
- **Socket.IO** - 실시간 WebSocket 통신
- **tsx** - TypeScript 실행 (개발용)

## 디렉토리 구조

```
src/
├── socket/            # Socket.IO 핸들러
│   └── socketHandler.ts    # 소켓 이벤트 처리
├── services/          # 비즈니스 로직
│   ├── deviceManager.ts    # 기기 관리
│   └── roomManager.ts      # Room 관리
└── index.ts           # 서버 엔트리 포인트
```

## 시작하기

### 필수 조건

- Node.js 18+
- npm 또는 yarn

### 설치

```bash
cd backend
npm install
```

### 개발 서버 실행

```bash
npm run dev
```

서버가 http://localhost:4000 에서 시작됩니다.

### 프로덕션 빌드 및 실행

```bash
npm run build
npm run start
```

## API 엔드포인트

### HTTP

| 메서드 | 경로 | 설명 |
|--------|------|------|
| GET | `/health` | 서버 상태 확인 |

### Socket.IO 이벤트

#### 클라이언트 → 서버

| 이벤트 | 페이로드 | 설명 |
|--------|----------|------|
| `device:register` | `{ name, type }` | 기기 등록 |
| `room:create` | `{ roomId, targetDeviceId }` | Room 생성 |
| `room:join` | `{ roomId }` | Room 참가 |
| `room:leave` | `{ roomId }` | Room 나가기 |
| `signaling` | `SignalingMessage` | WebRTC Signaling |

#### 서버 → 클라이언트

| 이벤트 | 페이로드 | 설명 |
|--------|----------|------|
| `devices:update` | `Device[]` | 기기 목록 업데이트 |
| `device:joined` | `Device` | 새 기기 연결 |
| `device:left` | `deviceId` | 기기 연결 해제 |
| `room:invite` | `{ roomId, from }` | Room 초대 |
| `room:user-joined` | `{ userId, device }` | Room 참가자 추가 |
| `room:user-left` | `{ userId }` | Room 참가자 나감 |
| `signaling` | `SignalingMessage` | WebRTC Signaling 메시지 |

## 핵심 기능

### 1. 기기 관리 (DeviceManager)
- 연결된 기기 목록 관리
- 기기 등록/해제 처리
- 네트워크별 기기 필터링 (Phase 2 예정)

### 2. Room 관리 (RoomManager)
- P2P 연결을 위한 Room 생성/삭제
- 참가자 관리
- 오래된 Room 자동 정리

### 3. WebRTC Signaling
- SDP Offer/Answer 중계
- ICE Candidate 교환
- Room 기반 메시지 라우팅

## 환경 변수

```env
PORT=4000                           # 서버 포트
FRONTEND_URL=http://localhost:3000  # 프론트엔드 URL (CORS)
```

## 스크립트

| 명령어 | 설명 |
|--------|------|
| `npm run dev` | 개발 서버 실행 (hot reload) |
| `npm run build` | TypeScript 빌드 |
| `npm run start` | 프로덕션 서버 실행 |
| `npm run lint` | ESLint 실행 |

## Phase 3 예정 기능

- 파일 중계 서버 (다른 네트워크 간 전송)
- Cloudflare R2 파일 저장
- 파일 자동 삭제 (24시간 후)
