# CrossDrop: Windows 호환 + 클립보드 동기화 설계

날짜: 2026-07-05
상태: 사용자 승인 완료 (대화 중 섹션별 승인)
범위: (1) Windows 호환성 수정, (2) 첫 유료 기능 — 클립보드 동기화

## 배경

CrossDrop은 AirDrop 유사 크로스플랫폼 파일 전송 Flutter 앱. macOS/iOS/Android 동작 확인 완료.
수익화를 위해 (a) 핵심 타겟 플랫폼인 Windows 지원을 완성하고 (b) 유저가 과금할 킬러 기능(클립보드 동기화)을 추가한다.

Windows 코드 감사 결과, 주 크래시 원인은 UDP 소켓 바인드 시 `reusePort: true` 옵션(Windows 미지원)으로 확인됨.

## 파트 1: Windows 호환 (A1 — 핵심 수정)

### 수정 항목

| # | 항목 | 파일 | 내용 |
|---|------|------|------|
| 1 | UDP 바인드 크래시 | `lib/core/network/discovery_service.dart:54,75` | `reusePort: !Platform.isWindows` 조건 적용. Windows에서 `reusePort: true`는 SocketException 발생 → 기기 탐색 전체 실패의 원인 |
| 2 | 저장경로 선택 UI | `lib/features/settings/settings_screen.dart` | 현재 iOS/기타 2분기뿐. 데스크톱(Windows/macOS)에서 `FilePicker.platform.getDirectoryPath()`로 저장 폴더 선택 가능하게 분기 추가 |
| 3 | 플랫폼 가드 정리 | `gal`·`permission_handler` 호출부 | 모바일 전용 가드 명시 (`Platform.isAndroid || Platform.isIOS`). 데스크톱에서 MissingPluginException 예방 |
| 4 | Windows 빌드 체크리스트 | `docs/windows-build-checklist.md` (신규) | 방화벽 인바운드 허용(UDP 53317, TCP 53318/53319), Visual Studio 2022 요구사항, 빌드→실행→기기탐색 검증 절차 |

### 검증

- macOS: `flutter analyze` 통과 + 기존 macOS↔iPhone 전송 회귀 확인
- Windows PC(사용자 보유): 체크리스트 순서대로 실빌드 → 기기 탐색 → 파일 송수신 테스트

## 파트 2: 클립보드 동기화 (B2 — 첫 유료 기능)

### 컴포넌트

1. **`ClipboardSyncService`** (`lib/core/services/clipboard_sync_service.dart`, 신규)
   - 단일 책임: 클립보드 감시(데스크톱), 송신, 수신 반영, 루프 방지
   - 의존: `clipboard_watcher` 패키지 (Windows/macOS 지원), 기존 DiscoveryService의 기기 목록
2. **`POST /clipboard` 엔드포인트** (`lib/core/network/transfer_server.dart` 확장)
   - JSON body: `{ "text": string, "senderId": string, "senderName": string, "timestamp": int }`
   - 텍스트만 지원 (이미지는 다음 라운드)
   - 수신 시: 해당 기기의 opt-in 토글 확인 → 클립보드 반영 + 스낵바 알림
3. **`EntitlementService`** (`lib/core/services/entitlement_service.dart`, 신규)
   - 프리미엄 여부 판단 단일 창구. 이번 라운드: 설정 화면 숨김 디버그 토글(SharedPreferences)
   - 다음 라운드에 IAP(in_app_purchase) 연결 시 이 서비스 내부만 교체
4. **UI**
   - 홈 화면: "클립보드 보내기" 액션 (기기 선택 → 전송)
   - 설정 화면: 클립보드 동기화 섹션 — 전역 on/off, 기기별 수신 허용(opt-in), 자동 동기화(프리미엄)

### 동작 규칙

- **데스크톱 자동 동기화 (프리미엄)**: `clipboard_watcher` 복사 이벤트 → 동기화 허용된 온라인 기기에 push
- **모바일**: OS 백그라운드 제약으로 수동 보내기/받기 버튼만
- **루프 방지**: 수신하여 클립보드에 쓴 텍스트의 해시를 기억, 감시 이벤트에서 동일 해시면 송신 생략
- **무료 티어**: 수동 전송 하루 3회 (SharedPreferences 날짜별 카운터). 초과 시 프리미엄 안내 다이얼로그
- **프리미엄 티어**: 자동 동기화 + 히스토리 (최근 20개, 로컬 저장, 탭하여 재복사)

### 보안

- 기기별 수신 opt-in 필수 (기본 off) — 클립보드에는 비밀번호 등 민감정보 가능성
- **기술 부채(명시)**: 현재 전송은 평문 HTTP. TLS/인증은 다음 라운드 P0. 로컬 네트워크 한정 사용 전제

### 테스트

- 단위 테스트: 루프 방지(해시 비교), 무료 티어 카운터(날짜 경계 포함), EntitlementService 게이트
- 수동 E2E: Mac↔Windows 자동 동기화, 모바일 수동 송수신

## 범위 제외 (다음 라운드)

- TLS/인증 (P0), IAP 실연동, 클립보드 이미지 지원, 원격(인터넷) 전송, 이어보내기/전송 재개, MSIX 인스톨러, i18n

## 리스크

- `clipboard_watcher`의 macOS 감시는 폴링 기반(플랫폼 특성) — CPU 영향 미미하나 확인 필요
- Windows 실기기 검증은 사용자 PC에서만 가능 → 체크리스트 품질이 중요
