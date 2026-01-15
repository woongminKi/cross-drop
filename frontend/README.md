# CrossDrop Frontend

크로스 플랫폼 파일 전송 앱의 웹 프론트엔드입니다.

## 기술 스택

- **React 18** + **TypeScript**
- **Vite** - 빌드 도구
- **Tailwind CSS** - 스타일링
- **Zustand** - 상태 관리
- **Socket.IO Client** - 실시간 통신
- **WebRTC** - P2P 파일 전송

## 디렉토리 구조

```
src/
├── components/        # 재사용 가능한 UI 컴포넌트
│   ├── DeviceList.tsx       # 주변 기기 목록
│   ├── FileSelector.tsx     # 파일 선택기
│   ├── QRCodeDisplay.tsx    # QR 코드 표시
│   ├── QRScanner.tsx        # QR 코드 스캐너
│   ├── ReceiveModal.tsx     # 파일 수신 확인 모달
│   └── TransferProgress.tsx # 전송 진행률 표시
├── pages/             # 페이지 컴포넌트
│   ├── HomePage.tsx         # 메인 화면
│   └── TransferPage.tsx     # 파일 전송 화면
├── services/          # 서비스 레이어
│   ├── socketService.ts     # Socket.IO 연결 관리
│   └── webrtcService.ts     # WebRTC P2P 연결
├── stores/            # Zustand 상태 저장소
│   ├── deviceStore.ts       # 기기 상태 관리
│   └── transferStore.ts     # 전송 상태 관리
├── App.tsx            # 메인 앱 컴포넌트
├── main.tsx           # 엔트리 포인트
└── index.css          # 글로벌 스타일
```

## 시작하기

### 필수 조건

- Node.js 18+ 
- npm 또는 yarn

### 설치

```bash
cd frontend
npm install
```

### 개발 서버 실행

```bash
npm run dev
```

http://localhost:3000 에서 앱을 확인할 수 있습니다.

### 빌드

```bash
npm run build
```

빌드 결과물은 `dist/` 폴더에 생성됩니다.

## 주요 기능

### 1. 기기 발견
- Socket.IO를 통해 같은 네트워크의 다른 기기 목록을 자동으로 표시
- 기기 이름과 타입(모바일/데스크톱) 표시

### 2. QR 코드 연결
- 내 기기의 QR 코드를 표시하여 다른 기기가 스캔
- 카메라로 다른 기기의 QR 코드를 스캔하여 연결

### 3. 파일 전송
- 드래그 앤 드롭 또는 파일 선택기로 파일 선택
- WebRTC DataChannel을 통한 P2P 직접 전송
- 실시간 전송 진행률 표시

### 4. 파일 수신
- 파일 전송 요청 시 수락/거절 모달 표시
- 수락 시 자동 다운로드

## 환경 변수

```env
VITE_API_URL=http://localhost:4000  # 백엔드 서버 URL (선택)
```

## 스크립트

| 명령어 | 설명 |
|--------|------|
| `npm run dev` | 개발 서버 실행 |
| `npm run build` | 프로덕션 빌드 |
| `npm run preview` | 빌드 결과물 미리보기 |
| `npm run lint` | ESLint 실행 |
