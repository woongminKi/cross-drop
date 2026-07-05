# CrossDrop 개발 진행 현황 (2026.02.04)

## 1. 완료된 작업

### 1.1 프로젝트 기초 구축 (2026.01.19)
- Flutter 프로젝트 생성 및 구조 설계
- 기술 스택 선정: Flutter 3.38.7 + Riverpod + Dart

### 1.2 핵심 기능 구현
| 기능 | 상태 | 설명 |
|------|------|------|
| 기기 탐색 | ✅ 완료 | UDP Broadcast (포트 53317), 2초 주기 |
| 웹 서버 | ✅ 완료 | HTTP (포트 53318), 브라우저 파일 업로드 |
| QR 코드 연결 | ✅ 완료 | 웹 서버 URL을 QR로 표시 |
| 설정 서비스 | ✅ 완료 | 기기명, 저장경로, 자동수락, 다크모드 |
| 파일 선택/전송 | ✅ 완료 | file_picker 사용, 다중 파일 지원 |

### 1.3 macOS 빌드
- Release 빌드 완료 (`cross_drop.app` 85.9MB)
- Entitlements 권한 설정 완료 (샌드박스, 네트워크, 파일접근)
- 테스트 완료: QR 코드로 아이폰/안드로이드에서 파일 전송 확인

### 1.4 문서화 (2026.02.04)
- `CLAUDE.md` 생성: Claude Code용 프로젝트 가이드
- 개발 원칙 및 아키텍처 문서화

---

## 2. 진행 중인 작업

### 2.1 Windows 빌드 및 테스트 준비
**목표**: Windows PC에서 CrossDrop 실행

**필요 환경**:
- Flutter SDK for Windows
- Visual Studio 2022 + "Desktop development with C++" 워크로드

**실행 방법**:
```powershell
cd cross_drop
flutter doctor          # 환경 확인
flutter pub get         # 의존성 설치
flutter run -d windows  # 실행
flutter build windows   # 빌드
```

**예상 이슈**:
- Windows 방화벽에서 UDP/TCP 포트 (53317, 53318) 허용 필요
- 네트워크 권한 설정 확인 필요

---

## 3. 앞으로 해야 할 작업

### 3.1 플랫폼별 빌드 및 테스트
| 플랫폼 | 상태 | 비고 |
|--------|------|------|
| macOS | ✅ 완료 | 테스트 완료 |
| Windows | 🔄 진행중 | 환경 설정 필요 |
| iOS | ⏳ 대기 | Apple Developer 계정 필요 |
| Android | ⏳ 대기 | APK 빌드 필요 |

### 3.2 기능 개선
- [ ] **양방향 전송**: 맥북 → 폰 방향 파일 전송 (현재 폰 → 맥북만 가능)
- [ ] **전송 진행률**: 대용량 파일 전송 시 진행률 표시 개선
- [ ] **전송 기록**: 전송 히스토리 관리 및 UI

### 3.3 UI/UX 개선
- [ ] **다크 모드**: 테마 전환 기능 (설정에 토글 있음, UI 적용 필요)
- [ ] **애니메이션**: 전송 상태 애니메이션 개선
- [ ] **다국어 지원**: 한국어/영어

### 3.4 네트워킹 고도화
- [ ] **P2P 전송**: WebRTC 활용한 직접 연결 (현재 미사용)
- [ ] **대용량 파일**: 청크 단위 전송 및 재개 기능
- [ ] **보안**: 전송 데이터 암호화

### 3.5 배포 준비
- [ ] **앱 아이콘**: 플랫폼별 아이콘 디자인
- [ ] **스플래시 화면**: 앱 시작 화면
- [ ] **앱스토어 등록**: iOS App Store, Google Play Store

---

## 4. 주요 파일 경로

| 항목 | 경로 |
|------|------|
| Flutter 프로젝트 | `cross_drop/` |
| 핵심 로직 | `cross_drop/lib/core/` |
| 화면 UI | `cross_drop/lib/features/` |
| macOS 빌드 | `cross_drop/build/macos/Build/Products/Release/` |
| Windows 빌드 | `cross_drop/build/windows/x64/runner/Release/` |
| 프로젝트 문서 | `CLAUDE.md` |
| 이전 작업 내용 | `260119 크로스드랍 작업내용.md` |

---

## 5. 네트워크 포트 정보

| 포트 | 프로토콜 | 용도 |
|------|----------|------|
| 53317 | UDP | 기기 탐색 (Discovery) |
| 53318 | HTTP | 웹 파일 업로드 서버 |

---

## 6. 다음 세션 우선순위

1. **Windows 빌드 테스트** - Windows PC에서 실행 확인
2. **양방향 전송 구현** - 맥북에서 폰으로 파일 보내기
3. **Android APK 빌드** - 앱 설치 없이 웹으로도 가능하지만 네이티브 앱 제공
