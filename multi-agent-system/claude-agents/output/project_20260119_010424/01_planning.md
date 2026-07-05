# CrossDrop - 기능 명세 및 아키텍처 설계

## 1. 기능 목록

| ID | 기능명 | 설명 | 우선순위 |
|----|--------|------|----------|
| F1 | 기기 자동 발견 | mDNS로 같은 WiFi 네트워크 내 CrossDrop 기기 자동 탐지 | P0 |
| F2 | QR 코드 연결 | QR 코드 스캔으로 기기 간 즉시 페어링 | P0 |
| F3 | P2P 파일 전송 | WebRTC DataChannel로 이미지/동영상/문서 전송 | P0 |
| F4 | 전송 진행률 | 실시간 전송 상태 및 진행률 표시 | P1 |
| F5 | 수신 승인/거절 | 파일 수신 전 사용자 확인 요청 | P1 |
| F6 | 기기 프로필 | 기기명, 아이콘 설정 및 표시 | P2 |
| F7 | 전송 이력 | 최근 전송/수신 파일 목록 관리 | P2 |

## 2. 데이터 모델

```typescript
// 기기 정보
interface Device {
  id: string;
  name: string;
  platform: 'ios' | 'android' | 'windows' | 'macos';
  ip: string;
  port: number;
}

// 파일 메타데이터
interface FileMetadata {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  checksum?: string;
}

// 전송 세션
interface TransferSession {
  id: string;
  sender: Device;
  receiver: Device;
  files: FileMetadata[];
  status: 'pending' | 'accepted' | 'transferring' | 'completed' | 'rejected' | 'failed';
  progress: number; // 0-100
}

// WebRTC 시그널링 메시지
interface SignalMessage {
  type: 'offer' | 'answer' | 'ice-candidate';
  sessionId: string;
  payload: RTCSessionDescription | RTCIceCandidate;
}
```

## 3. 컴포넌트 구조

```
lib/
├── main.dart
├── app.dart
│
├── core/
│   ├── network/
│   │   ├── mdns_discovery.dart      # mDNS 기기 발견
│   │   ├── webrtc_manager.dart      # WebRTC 연결 관리
│   │   └── signaling_server.dart    # HTTP 시그널링
│   ├── services/
│   │   ├── file_transfer_service.dart
│   │   └── qr_code_service.dart
│   └── models/
│       ├── device.dart
│       ├── file_metadata.dart
│       └── transfer_session.dart
│
├── features/
│   ├── home/                        # 메인 화면 (기기 목록)
│   │   ├── home_screen.dart
│   │   ├── device_list_widget.dart
│   │   └── home_controller.dart
│   ├── transfer/                    # 전송 화면
│   │   ├── transfer_screen.dart
│   │   ├── progress_widget.dart
│   │   └── transfer_controller.dart
│   ├── receive/                     # 수신 승인 다이얼로그
│   │   └── receive_request_dialog.dart
│   └── settings/                    # 설정 화면
│       ├── settings_screen.dart
│       └── settings_controller.dart
│
└── shared/
    ├── widgets/
    │   ├── device_avatar.dart
    │   └── qr_scanner_widget.dart
    └── utils/
        └── file_utils.dart
```

## 4. 기술 스택

**Flutter 3.x** + **Riverpod**(상태관리) + **multicast_dns**(mDNS) + **flutter_webrtc**(P2P) + **mobile_scanner**(QR) + **shelf**(HTTP 시그널링)

---

## 5. 작업 분해 (Task Breakdown)

| 단계 | 작업 | 담당 | 의존성 |
|------|------|------|--------|
| 1 | 프로젝트 셋업 & 기본 구조 | Frontend | - |
| 2 | mDNS 기기 발견 구현 | Backend | 1 |
| 3 | HTTP 시그널링 서버 구현 | Backend | 1 |
| 4 | WebRTC P2P 연결 구현 | Backend | 3 |
| 5 | QR 코드 생성/스캔 구현 | Frontend | 1 |
| 6 | 파일 선택 & 전송 로직 | Backend | 4 |
| 7 | 수신 승인/거절 UI | Frontend | 6 |
| 8 | 진행률 표시 UI | Frontend | 6 |
| 9 | 설정 화면 | Frontend | 1 |
| 10 | 플랫폼별 테스트 & 최적화 | QA | 1-9 |
