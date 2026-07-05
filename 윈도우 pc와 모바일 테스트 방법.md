# Cross Drop - Windows PC와 모바일 테스트 방법

## 테스트 환경 준비

### 1. Windows PC용 앱 빌드

#### 사전 요구사항
- Windows PC (Windows 10 이상)
- Flutter SDK 설치
- Visual Studio 2022 (Desktop development with C++ 워크로드 포함)

#### 빌드 단계
```bash
# 1. 프로젝트를 Windows PC로 복사 (USB, 클라우드, Git 등)

# 2. Flutter 환경 확인
flutter doctor

# 3. 의존성 설치
flutter pub get

# 4. Windows 앱 빌드
flutter build windows --release

# 5. 실행 파일 위치
# build\windows\x64\runner\Release\cross_drop.exe
```

#### 배포
- `build\windows\x64\runner\Release\` 폴더 전체를 압축
- 다른 Windows PC에서는 해당 폴더의 `cross_drop.exe` 실행

---

### 2. Android 폰용 APK

#### 빌드 (Mac 또는 Windows에서)
```bash
flutter build apk --release
```

#### 결과물 위치
```
build/app/outputs/flutter-apk/app-release.apk
```

#### 설치
- APK 파일을 Android 폰으로 전송
- 파일 관리자에서 APK 실행하여 설치

---

### 3. iPhone용 앱

#### 사전 요구사항
- Mac (Xcode 설치 필수)
- Apple Developer 계정
- iPhone과 Mac 연결 케이블

#### 방법 A: 개발용 직접 설치 (무료 계정 가능)
```bash
# 1. iOS 빌드
flutter build ios --debug

# 2. Xcode로 프로젝트 열기
open ios/Runner.xcworkspace
```

**Xcode에서:**
1. Runner 프로젝트 선택
2. Signing & Capabilities 탭
3. Team에서 본인 Apple ID 선택
4. iPhone 연결 후 타겟 디바이스로 선택
5. Run 버튼 클릭 (또는 Cmd + R)

> 무료 계정은 7일마다 재설치 필요

#### 방법 B: TestFlight 배포 (유료 개발자 계정)
```bash
flutter build ios --release
```
- Xcode에서 Product > Archive
- App Store Connect에 업로드
- TestFlight 앱에서 설치

---

## 테스트 시나리오

### 테스트 1: Windows PC <-> Android 폰

| 단계 | 작업 |
|------|------|
| 1 | Windows PC에서 `cross_drop.exe` 실행 |
| 2 | Android 폰에서 CrossDrop APK 실행 |
| 3 | 같은 WiFi 네트워크 연결 확인 |
| 4 | 주변 기기에서 서로 발견되는지 확인 |
| 5 | PC → 폰 파일 전송 테스트 |
| 6 | 폰 → PC 파일 전송 테스트 |

### 테스트 2: Windows PC <-> iPhone

| 단계 | 작업 |
|------|------|
| 1 | Windows PC에서 `cross_drop.exe` 실행 |
| 2 | iPhone에서 CrossDrop 앱 실행 |
| 3 | 같은 WiFi 네트워크 연결 확인 |
| 4 | 주변 기기에서 서로 발견되는지 확인 |
| 5 | PC → iPhone 파일 전송 테스트 |
| 6 | iPhone → PC 파일 전송 테스트 |

### 테스트 3: Android 폰 <-> iPhone (추가)

| 단계 | 작업 |
|------|------|
| 1 | Android 폰에서 CrossDrop 실행 |
| 2 | iPhone에서 CrossDrop 실행 |
| 3 | 같은 WiFi 네트워크 연결 확인 |
| 4 | 서로 발견되는지 확인 |
| 5 | 양방향 파일 전송 테스트 |

### 테스트 4: macOS <-> 모바일 기기

| 단계 | 작업 |
|------|------|
| 1 | macOS에서 `cross_drop.app` 실행 |
| 2 | Android/iPhone에서 CrossDrop 실행 |
| 3 | 같은 WiFi 네트워크 연결 확인 |
| 4 | 서로 발견되는지 확인 |
| 5 | 양방향 파일 전송 테스트 |

---

## 체크리스트

- [ ] Windows PC 앱 빌드 완료
- [ ] Android APK 빌드 완료
- [x] macOS 앱 빌드 완료 (2025-01-22)
- [ ] iPhone 앱 설치 완료 (Xcode에서 코드 서명 필요)
- [ ] Windows <-> Android 파일 전송 테스트
- [ ] Windows <-> iPhone 파일 전송 테스트
- [ ] Android <-> iPhone 파일 전송 테스트
- [ ] macOS <-> 기타 기기 파일 전송 테스트

---

## 빌드 명령어 요약

| 플랫폼 | 명령어 | 결과물 |
|--------|--------|--------|
| Windows | `flutter build windows --release` | `build/windows/x64/runner/Release/` |
| Android | `flutter build apk --release` | `build/app/outputs/flutter-apk/app-release.apk` |
| iOS | `flutter build ios --release` | Xcode Archive |
| macOS | `flutter build macos --release` | `build/macos/Build/Products/Release/` |
