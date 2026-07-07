# CrossDrop 진행 상황 정리

작성일: 2026-07-06
브랜치: `feature/windows-clipboard-sync` (원격 push 완료)
관련 문서:
- 설계 스펙: `docs/superpowers/specs/2026-07-05-windows-compat-clipboard-sync-design.md`
- 구현 플랜: `docs/superpowers/plans/2026-07-05-windows-compat-clipboard-sync.md`
- Windows 검증 절차: `docs/windows-build-checklist.md`

---

## 1. 완료된 작업

13개 태스크 전체 구현 완료. 최종 코드 리뷰 결과 **READY_WITH_NOTES** (승인 — 아래 "다음 라운드" 제약 전제).

### 파트 1: Windows 호환 수정

| 항목 | 내용 | 커밋 |
|------|------|------|
| UDP 바인드 크래시 수정 | `reusePort: !Platform.isWindows` — Windows에서 SocketException으로 기기 탐색 전체가 실패하던 주 크래시 원인 해결 (`lib/core/network/discovery_service.dart`) | d3f1b1b |
| 저장경로 표시 수정 | 홈 경로 축약(`~`)을 macOS 한정으로 제한 (`lib/features/settings/settings_screen.dart`) | cd2d079 |
| Windows 빌드 체크리스트 | 방화벽 인바운드(UDP 53317, TCP 53318/53319), VS 2022 요구사항, 빌드→탐색→송수신 검증 절차 문서화 | cac2a01 |
| UDP 바인드 실패 로깅 | 바인드 실패 시 로그 + 방화벽 문서 보강 | 380f1af |

### 파트 2: 클립보드 동기화 (첫 유료 기능)

| 컴포넌트 | 내용 | 커밋 |
|----------|------|------|
| `clipboard_watcher` 도입 | 데스크톱(Windows/macOS) 클립보드 감시 | 5d77577 |
| `AppSettings` 확장 | `isPremium`, `clipboardReceiveEnabled`, `clipboardAutoSync`, 일일 카운터, 기기별 허용 목록 | 56417a7, fffca7d |
| `EntitlementService` | 프리미엄 판단 단일 창구 + 무료 티어 쿼터(하루 3회, 날짜 경계 처리). 다음 라운드 IAP 연동 시 이 서비스 내부만 교체 | b2b3b4e |
| `POST /clipboard` 엔드포인트 | transfer_server 확장. 1MiB 바디 제한, 잘못된 JSON → 400, 거부 → 403 | 551dbf1, 7861aa0 |
| `ClipboardSyncService` | 감시/송신/수신 반영/루프 방지(해시 가드), 히스토리(최근 20개, 로컬 JSON), 프리미엄 자동 동기화 | 8b1c650, 7861aa0, dc935e6 |
| Riverpod 프로바이더 배선 | `entitlementServiceProvider`, `clipboardSyncServiceProvider` + 설정 노티파이어 확장 | 98f3dc5 |
| 설정 UI | 클립보드 섹션(수신 opt-in, 자동 동기화 PRO 게이트, 히스토리 PRO 게이트), 버전 7회 탭 숨김 디버그 프리미엄 토글 | 19653f8, 15ecebd |
| 히스토리 화면 | `clipboard_history_screen.dart` — 탭하여 재복사 | 19653f8 |
| 홈 화면 배선 | "클립보드 보내기" 액션(기기 선택 → 전송), 수신 다이얼로그('항상 허용' 체크박스), 스낵바 알림 | cf9cad0, 15ecebd |

### 품질 게이트 (통과)

- `flutter analyze`: 신규 이슈 0건 (기존 25건은 변경 전부터 존재)
- `flutter test`: 신규 테스트 포함 15개 통과 (widget_test.dart 1건 실패는 기존 이슈)
- 배치별 스펙 리뷰 + 코드 품질 리뷰 + 전체 브랜치 최종 리뷰(opus) 완료
- 총 17커밋 (기능 16 + gitignore 1)

### 배포/저장소

- 원격 저장소: https://github.com/woongminKi/cross-drop
- `feature/windows-clipboard-sync` push 완료
- 원격 `main`은 예전 웹 버전(frontend/backend/shared)이 있어 **그대로 둠** (사용자 결정, 2026-07-06). Flutter 프로젝트와 히스토리가 달라 병합/덮어쓰기는 추후 결정
- macOS 빌드 환경 수정 완료 (커밋 `177547c`): Flutter arm64 캐시 재설치 + `ARCHS=x86_64` 하드코딩 제거
- GitHub Actions Windows 빌드 워크플로우 추가 (커밋 `77cdd88`) — 아래 2-2 참고

---

## 2. 남은 작업 (사용자 검증)

### 2-1. macOS 수동 검증 (Task 13) — ✅ 빌드 환경 수정 완료 (2026-07-06)

macOS 빌드 실패 원인 두 가지를 발견해 모두 수정함:

1. **Flutter Dart SDK 캐시가 x86_64(Intel)로 설치됨** — 과거 Rosetta 터미널에서 받아진 캐시. `/opt/homebrew/share/flutter/bin/cache` 삭제 후 arm64 캐시 재다운로드로 해결
2. **`macos/Runner.xcodeproj`에 `ARCHS = x86_64` 하드코딩** (3개 빌드 구성) — arm64 데스티네이션이 차단되던 원인. 제거하여 기본 아키텍처로 복원

수정 후 `flutter build macos --debug` 성공 확인 (arm64 네이티브 바이너리 생성).

남은 검증 절차:

1. `cd cross_drop && flutter run -d macos`
2. 설정 → 버전 항목 7회 연속 탭 → 프리미엄(PRO) 토글 확인
3. 클립보드 보내기/받기 테스트 (수신 기기에서 opt-in 필요)

### 2-2. Windows PC 실기기 검증 — 🔧 CI 빌드 방식 도입 (진행 중, 2026-07-06)

Windows PC에 git/node/Flutter/VS가 전혀 없는 환경이라, 로컬 빌드 대신 **GitHub Actions로 원격 빌드 → .exe 다운로드** 방식으로 전환.

- `.github/workflows/windows-build.yml` 추가 (커밋 `77cdd88`): `feature/windows-clipboard-sync` push 시 `windows-latest` 러너가 `flutter build windows --release` 실행 → `crossdrop-windows` 아티팩트(zip) 업로드
- **⚠️ 첫 실행(Run #1) 실패**: "Build Windows release" 단계에서 실패. 실패 로그 확인에 GitHub 관리자 인증(`gh auth login`)이 필요해 원인 미확정 상태
  - 확인 경로: https://github.com/woongminKi/cross-drop/actions
  - 흔한 원인 후보: Flutter 버전 불일치, 플러그인의 Windows 미지원, C++ 컴파일 오류 → 로그 확보 후 수정 예정

**빌드 성공 시 Windows PC 검증 절차 (설치 불필요):**
1. 브라우저로 GitHub Actions 페이지 접속 → 성공한 실행 → `crossdrop-windows` 아티팩트 zip 다운로드
2. 압축 해제 후 `cross_drop.exe` 실행 (USB 이동 가능)
3. 첫 실행 시 Windows 방화벽 팝업 "허용" 클릭
4. `docs/windows-build-checklist.md`의 기기 탐색 → 파일 송수신 → 클립보드 동기화 테스트 진행

> 참고: macOS에서는 Windows 크로스 빌드 불가(Flutter 제약)라 CI 빌드가 최선. 로컬 빌드하려면 Windows에 Flutter SDK + Visual Studio 2022 설치 필요.

### 2-3. 검증 완료 후

- `feature/windows-clipboard-sync` → 로컬 `main` 병합 여부 결정
- 원격 `main` 처리 방침 결정 (예전 웹 버전 유지/교체)

---

## 3. 다음 라운드 (범위 제외 — 스펙에 명시)

우선순위 순:

1. **TLS/인증 (P0)** — 현재 평문 HTTP·무인증. 로컬 네트워크 한정 사용 전제의 기술 부채
2. **IAP 실연동** — `EntitlementService` 내부만 교체하면 되도록 설계됨
3. 클립보드 이미지 지원
4. 원격(인터넷) 전송, 이어보내기/전송 재개
5. MSIX 인스톨러, i18n(현재 한국어 하드코딩)

리뷰에서 보류된 개선 항목:
- 수신 거부 시 403 응답에 "사용 중(busy)" 구분 없음 — v1에서는 단일 403
- 쿼터는 전역 카운터(기기별 아님) — 프리미엄 전환 유도 관점에서 현행 유지
