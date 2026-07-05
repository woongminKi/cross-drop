# Windows 호환 + 클립보드 동기화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** CrossDrop을 Windows에서 동작하게 만들고(UDP 바인드 크래시 수정), 첫 유료 기능인 클립보드 동기화(수동 전송 + 데스크톱 자동 동기화 + 히스토리)를 추가한다.

**Architecture:** 기존 HTTP transfer_server(53318)에 `POST /clipboard` 엔드포인트를 추가하고, 신규 `ClipboardSyncService`가 감시·송수신·루프방지·히스토리를 담당한다. `EntitlementService`가 프리미엄 게이트의 단일 창구(이번 라운드는 로컬 디버그 토글, 추후 IAP 교체). Windows 크래시의 근본 원인은 `RawDatagramSocket.bind`의 `reusePort: true`(Windows 미지원)이다.

**Tech Stack:** Flutter/Dart, Riverpod(StateNotifier), `clipboard_watcher`(데스크톱 클립보드 감시), 자체 JSON 설정 파일(SettingsService — shared_preferences 미사용 프로젝트).

**작업 디렉토리:** 모든 flutter 명령은 `cross_drop/`에서 실행. git 명령은 저장소 루트(`cross-drop/`)에서 실행.

**스펙:** `docs/superpowers/specs/2026-07-05-windows-compat-clipboard-sync-design.md`

---

## 파일 구조

| 파일 | 작업 | 책임 |
|------|------|------|
| `cross_drop/lib/core/network/discovery_service.dart` | 수정 | reusePort Windows 조건 |
| `cross_drop/lib/features/settings/settings_screen.dart` | 수정 | Windows 경로 표시, 클립보드 설정 섹션, 프리미엄 디버그 토글 |
| `docs/windows-build-checklist.md` | 생성 | Windows 빌드/방화벽/검증 절차 |
| `cross_drop/lib/core/services/settings_service.dart` | 수정 | AppSettings에 클립보드/프리미엄 필드 추가 |
| `cross_drop/lib/core/services/entitlement_service.dart` | 생성 | 프리미엄 판정 + 무료 일일 쿼터 |
| `cross_drop/lib/core/services/clipboard_sync_service.dart` | 생성 | 클립보드 감시/송수신/루프방지/히스토리 |
| `cross_drop/lib/core/network/transfer_server.dart` | 수정 | `POST /clipboard` 엔드포인트 |
| `cross_drop/lib/core/providers/providers.dart` | 수정 | 신규 서비스 프로바이더 + SettingsNotifier 메서드 |
| `cross_drop/lib/features/home/home_screen.dart` | 수정 | 클립보드 보내기 액션, 수신 다이얼로그, 서비스 배선 |
| `cross_drop/lib/features/clipboard/clipboard_history_screen.dart` | 생성 | 히스토리 화면 (프리미엄) |
| `cross_drop/test/app_settings_test.dart` | 생성 | AppSettings 직렬화 테스트 |
| `cross_drop/test/clipboard_quota_test.dart` | 생성 | 쿼터 로직 테스트 |
| `cross_drop/test/clipboard_loop_guard_test.dart` | 생성 | 루프 방지 테스트 |

---

### Task 1: Windows UDP 바인드 크래시 수정 (reusePort)

**Files:**
- Modify: `cross_drop/lib/core/network/discovery_service.dart:50-56` 및 `:71-76`

배경: Dart의 `reusePort: true`는 Windows에서 미지원 → `SocketException` → UDP 리스너 실패 → 기기 탐색 전체 불능. 이것이 Windows에서 막혔던 주 원인.

- [ ] **Step 1: 첫 번째 bind 수정**

`discovery_service.dart` 50-55행의 기존 코드:

```dart
      _udpSocket = await RawDatagramSocket.bind(
        InternetAddress.anyIPv4,
        _udpPort,
        reuseAddress: true,
        reusePort: true,
      );
```

다음으로 교체:

```dart
      _udpSocket = await RawDatagramSocket.bind(
        InternetAddress.anyIPv4,
        _udpPort,
        reuseAddress: true,
        // reusePort is not supported on Windows and throws SocketException
        reusePort: !Platform.isWindows,
      );
```

- [ ] **Step 2: 폴백 bind(71-76행)도 동일하게 수정**

기존:

```dart
        _udpSocket = await RawDatagramSocket.bind(
          InternetAddress.anyIPv4,
          _udpPort + 1,
          reuseAddress: true,
          reusePort: true,
        );
```

교체:

```dart
        _udpSocket = await RawDatagramSocket.bind(
          InternetAddress.anyIPv4,
          _udpPort + 1,
          reuseAddress: true,
          reusePort: !Platform.isWindows,
        );
```

(`dart:io`는 이미 import되어 있어 `Platform` 사용 가능)

- [ ] **Step 3: 분석 실행**

Run: `cd cross_drop && flutter analyze`
Expected: `No issues found!` (기존 이슈가 있다면 이 변경으로 새 이슈가 늘지 않았는지만 확인)

- [ ] **Step 4: Commit**

```bash
git add cross_drop/lib/core/network/discovery_service.dart
git commit -m "fix: disable reusePort on Windows to prevent UDP bind failure"
```

---

### Task 2: Windows 경로 표시 안전화 (_formatPath)

**Files:**
- Modify: `cross_drop/lib/features/settings/settings_screen.dart:158-165`

배경: `_formatPath`가 `/Users/` 문자열을 무조건 파싱 — Windows 경로(`C:\Users\...`)에서 의미 없고 잠재적으로 이상한 표시. macOS에서만 `~` 치환하도록 제한.

- [ ] **Step 1: `_formatPath` 교체**

기존 (158-165행):

```dart
  String _formatPath(String path) {
    // Replace home directory with ~
    final home = '/Users/${path.split('/Users/').last.split('/').first}';
    if (path.startsWith(home)) {
      return path.replaceFirst(home, '~');
    }
    return path;
  }
```

교체:

```dart
  String _formatPath(String path) {
    if (Platform.isMacOS && path.contains('/Users/')) {
      final home = '/Users/${path.split('/Users/').last.split('/').first}';
      if (path.startsWith(home)) {
        return path.replaceFirst(home, '~');
      }
    }
    return path;
  }
```

- [ ] **Step 2: 분석 + Commit**

Run: `cd cross_drop && flutter analyze`
Expected: 새 이슈 없음

```bash
git add cross_drop/lib/features/settings/settings_screen.dart
git commit -m "fix: limit home path abbreviation to macOS in settings display"
```

---

### Task 3: Windows 빌드 체크리스트 문서

**Files:**
- Create: `docs/windows-build-checklist.md`

- [ ] **Step 1: 문서 작성**

아래 내용 그대로 생성:

````markdown
# CrossDrop Windows 빌드 & 검증 체크리스트

Windows PC에서 아래 순서대로 진행한다. (Flutter는 macOS에서 Windows 앱을 빌드할 수 없음)

## 1. 사전 요구사항

- [ ] Windows 10 이상
- [ ] [Flutter SDK](https://docs.flutter.dev/get-started/install/windows) 설치, PATH 등록
- [ ] Visual Studio 2022 + **"Desktop development with C++"** 워크로드
- [ ] `flutter doctor` 실행 → "Visual Studio" 항목 체크 통과 확인

## 2. 프로젝트 가져오기

```powershell
git clone <저장소 URL>
cd cross-drop\cross_drop
flutter pub get
```

## 3. 방화벽 인바운드 허용 (관리자 PowerShell)

CrossDrop은 UDP 53317(탐색), TCP 53318(전송), TCP 53319(웹 업로드)를 사용한다.

```powershell
netsh advfirewall firewall add rule name="CrossDrop UDP Discovery" dir=in action=allow protocol=UDP localport=53317
netsh advfirewall firewall add rule name="CrossDrop TCP Transfer" dir=in action=allow protocol=TCP localport=53318
netsh advfirewall firewall add rule name="CrossDrop TCP Web" dir=in action=allow protocol=TCP localport=53319
```

> 참고: 최초 실행 시 Windows가 네트워크 액세스 허용 팝업을 띄우면 "개인 네트워크" 허용 선택.
> 공용(Public) 프로필 네트워크에서는 탐색이 차단될 수 있음 → 네트워크를 "개인"으로 변경.

## 4. 디버그 실행

```powershell
flutter run -d windows
```

- [ ] 앱 실행됨 (크래시 없음)
- [ ] 설정 → 내 기기에 올바른 로컬 IP 표시 (192.168.x.x 등)

## 5. 기기 탐색 검증 (같은 와이파이에 Mac/폰 준비)

- [ ] 설정 → 자동 수락 ON
- [ ] 상대 기기(Mac/폰)에서 Windows PC가 목록에 보임
- [ ] Windows에서 상대 기기가 목록에 보임
- 실패 시: 방화벽 규칙 재확인 → 네트워크 프로필(개인/공용) 확인 → 공유기 AP Isolation 꺼져 있는지 확인

## 6. 파일 전송 검증

- [ ] Windows → 폰: 이미지 1개 전송 성공
- [ ] 폰 → Windows: 파일 수신, `Downloads\CrossDrop`에 저장 확인
- [ ] 100MB 이상 파일 1개 전송 성공 (진행률 표시 확인)
- [ ] QR 화면 → 폰 브라우저에서 접속 → 파일 업로드 성공

## 7. 릴리스 빌드

```powershell
flutter build windows --release
```

- 실행 파일: `build\windows\x64\runner\Release\cross_drop.exe`
- 배포: `Release\` 폴더 전체를 압축하여 전달 (exe 단독으로는 실행 불가 — DLL 포함 필요)

## 문제 발생 시 기록할 것

- `flutter run -d windows -v` 출력 마지막 50줄
- 재현 절차, 네트워크 구성(공유기/핫스팟), 상대 기기 종류
````

- [ ] **Step 2: Commit**

```bash
git add docs/windows-build-checklist.md
git commit -m "docs: add Windows build and verification checklist"
```

---

### Task 4: clipboard_watcher 의존성 추가

**Files:**
- Modify: `cross_drop/pubspec.yaml`

- [ ] **Step 1: 패키지 추가**

Run: `cd cross_drop && flutter pub add clipboard_watcher`
Expected: `pubspec.yaml`의 dependencies에 `clipboard_watcher: ^x.y.z` 추가되고 `Got dependencies!`

(실패 시 — 네트워크 등 — `pubspec.yaml`의 `dependencies:` 아래 `gal: ^2.3.0` 다음 줄에 `clipboard_watcher: ^0.2.1` 수동 추가 후 `flutter pub get`)

- [ ] **Step 2: macOS 빌드 확인**

Run: `cd cross_drop && flutter build macos --debug 2>&1 | tail -5`
Expected: `✓ Built build/macos/...` (clipboard_watcher는 macOS/Windows/Linux 네이티브 플러그인 — 빌드 통과 확인 필수)

- [ ] **Step 3: Commit**

```bash
git add cross_drop/pubspec.yaml cross_drop/pubspec.lock cross_drop/macos
git commit -m "feat: add clipboard_watcher for desktop clipboard monitoring"
```

---

### Task 5: AppSettings 확장 (클립보드/프리미엄 필드)

**Files:**
- Modify: `cross_drop/lib/core/services/settings_service.dart`
- Test: `cross_drop/test/app_settings_test.dart`

- [ ] **Step 1: 실패하는 테스트 작성**

`cross_drop/test/app_settings_test.dart` 생성:

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:cross_drop/core/services/settings_service.dart';

void main() {
  group('AppSettings clipboard/premium fields', () {
    test('defaults are safe (opt-in off, not premium)', () {
      final s = AppSettings(deviceName: 'test', savePath: '/tmp');
      expect(s.isPremium, false);
      expect(s.clipboardReceiveEnabled, false);
      expect(s.clipboardAutoSync, false);
      expect(s.clipboardSendCount, 0);
      expect(s.clipboardSendDate, '');
      expect(s.clipboardAllowedDeviceIds, isEmpty);
    });

    test('json roundtrip preserves clipboard fields', () {
      final s = AppSettings(
        deviceName: 'test',
        savePath: '/tmp',
        isPremium: true,
        clipboardReceiveEnabled: true,
        clipboardAutoSync: true,
        clipboardSendCount: 2,
        clipboardSendDate: '2026-7-5',
        clipboardAllowedDeviceIds: ['dev-1', 'dev-2'],
      );
      final restored = AppSettings.fromJson(s.toJson());
      expect(restored.isPremium, true);
      expect(restored.clipboardReceiveEnabled, true);
      expect(restored.clipboardAutoSync, true);
      expect(restored.clipboardSendCount, 2);
      expect(restored.clipboardSendDate, '2026-7-5');
      expect(restored.clipboardAllowedDeviceIds, ['dev-1', 'dev-2']);
    });

    test('fromJson tolerates missing fields (old settings file)', () {
      final restored = AppSettings.fromJson({'deviceName': 'x', 'savePath': '/y'});
      expect(restored.isPremium, false);
      expect(restored.clipboardAllowedDeviceIds, isEmpty);
    });

    test('copyWith updates only given clipboard fields', () {
      final s = AppSettings(deviceName: 'test', savePath: '/tmp');
      final updated = s.copyWith(clipboardSendCount: 3, clipboardSendDate: '2026-7-5');
      expect(updated.clipboardSendCount, 3);
      expect(updated.clipboardSendDate, '2026-7-5');
      expect(updated.deviceName, 'test');
      expect(updated.isPremium, false);
    });
  });
}
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `cd cross_drop && flutter test test/app_settings_test.dart`
Expected: FAIL — `isPremium` 등 getter 미존재 컴파일 에러

- [ ] **Step 3: AppSettings 구현**

`settings_service.dart`의 `AppSettings` 클래스(5-53행)를 다음으로 교체:

```dart
class AppSettings {
  String deviceName;
  String savePath;
  bool autoAccept;
  bool isDarkMode;
  bool isDiscoverable;
  bool isPremium;
  bool clipboardReceiveEnabled;
  bool clipboardAutoSync;
  int clipboardSendCount;
  String clipboardSendDate;
  List<String> clipboardAllowedDeviceIds;

  AppSettings({
    required this.deviceName,
    required this.savePath,
    this.autoAccept = false,
    this.isDarkMode = false,
    this.isDiscoverable = true,
    this.isPremium = false,
    this.clipboardReceiveEnabled = false,
    this.clipboardAutoSync = false,
    this.clipboardSendCount = 0,
    this.clipboardSendDate = '',
    List<String>? clipboardAllowedDeviceIds,
  }) : clipboardAllowedDeviceIds = clipboardAllowedDeviceIds ?? [];

  Map<String, dynamic> toJson() => {
        'deviceName': deviceName,
        'savePath': savePath,
        'autoAccept': autoAccept,
        'isDarkMode': isDarkMode,
        'isDiscoverable': isDiscoverable,
        'isPremium': isPremium,
        'clipboardReceiveEnabled': clipboardReceiveEnabled,
        'clipboardAutoSync': clipboardAutoSync,
        'clipboardSendCount': clipboardSendCount,
        'clipboardSendDate': clipboardSendDate,
        'clipboardAllowedDeviceIds': clipboardAllowedDeviceIds,
      };

  factory AppSettings.fromJson(Map<String, dynamic> json) {
    return AppSettings(
      deviceName: json['deviceName'] as String? ?? '',
      savePath: json['savePath'] as String? ?? '',
      autoAccept: json['autoAccept'] as bool? ?? false,
      isDarkMode: json['isDarkMode'] as bool? ?? false,
      isDiscoverable: json['isDiscoverable'] as bool? ?? true,
      isPremium: json['isPremium'] as bool? ?? false,
      clipboardReceiveEnabled: json['clipboardReceiveEnabled'] as bool? ?? false,
      clipboardAutoSync: json['clipboardAutoSync'] as bool? ?? false,
      clipboardSendCount: json['clipboardSendCount'] as int? ?? 0,
      clipboardSendDate: json['clipboardSendDate'] as String? ?? '',
      clipboardAllowedDeviceIds:
          (json['clipboardAllowedDeviceIds'] as List?)?.cast<String>() ?? [],
    );
  }

  AppSettings copyWith({
    String? deviceName,
    String? savePath,
    bool? autoAccept,
    bool? isDarkMode,
    bool? isDiscoverable,
    bool? isPremium,
    bool? clipboardReceiveEnabled,
    bool? clipboardAutoSync,
    int? clipboardSendCount,
    String? clipboardSendDate,
    List<String>? clipboardAllowedDeviceIds,
  }) {
    return AppSettings(
      deviceName: deviceName ?? this.deviceName,
      savePath: savePath ?? this.savePath,
      autoAccept: autoAccept ?? this.autoAccept,
      isDarkMode: isDarkMode ?? this.isDarkMode,
      isDiscoverable: isDiscoverable ?? this.isDiscoverable,
      isPremium: isPremium ?? this.isPremium,
      clipboardReceiveEnabled: clipboardReceiveEnabled ?? this.clipboardReceiveEnabled,
      clipboardAutoSync: clipboardAutoSync ?? this.clipboardAutoSync,
      clipboardSendCount: clipboardSendCount ?? this.clipboardSendCount,
      clipboardSendDate: clipboardSendDate ?? this.clipboardSendDate,
      clipboardAllowedDeviceIds:
          clipboardAllowedDeviceIds ?? this.clipboardAllowedDeviceIds,
    );
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `cd cross_drop && flutter test test/app_settings_test.dart`
Expected: `All tests passed!`

- [ ] **Step 5: Commit**

```bash
git add cross_drop/lib/core/services/settings_service.dart cross_drop/test/app_settings_test.dart
git commit -m "feat: add clipboard sync and premium fields to AppSettings"
```

---

### Task 6: EntitlementService (프리미엄 게이트 + 일일 쿼터)

**Files:**
- Create: `cross_drop/lib/core/services/entitlement_service.dart`
- Test: `cross_drop/test/clipboard_quota_test.dart`

설계 메모: 쿼터 판정은 순수 함수(`ClipboardQuota`)로 분리해 파일IO 없이 테스트. `EntitlementService`는 SettingsService와 배선만 담당. IAP 도입 시 이 파일 내부만 교체하면 됨.

- [ ] **Step 1: 실패하는 테스트 작성**

`cross_drop/test/clipboard_quota_test.dart` 생성:

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:cross_drop/core/services/entitlement_service.dart';

void main() {
  final noon = DateTime(2026, 7, 5, 12);

  group('ClipboardQuota.canSend', () {
    test('premium always allowed', () {
      expect(
        ClipboardQuota.canSend(
            isPremium: true, lastDate: ClipboardQuota.dateKey(noon), count: 999, now: noon),
        true,
      );
    });

    test('free user under limit allowed', () {
      expect(
        ClipboardQuota.canSend(
            isPremium: false, lastDate: ClipboardQuota.dateKey(noon), count: 2, now: noon),
        true,
      );
    });

    test('free user at limit blocked', () {
      expect(
        ClipboardQuota.canSend(
            isPremium: false, lastDate: ClipboardQuota.dateKey(noon), count: 3, now: noon),
        false,
      );
    });

    test('count resets on a new day', () {
      final yesterdayKey = ClipboardQuota.dateKey(DateTime(2026, 7, 4));
      expect(
        ClipboardQuota.canSend(isPremium: false, lastDate: yesterdayKey, count: 3, now: noon),
        true,
      );
    });

    test('empty lastDate treated as fresh day', () {
      expect(ClipboardQuota.canSend(isPremium: false, lastDate: '', count: 3, now: noon), true);
    });
  });

  group('ClipboardQuota.nextCount', () {
    test('increments within same day', () {
      expect(ClipboardQuota.nextCount(lastDate: ClipboardQuota.dateKey(noon), count: 1, now: noon), 2);
    });

    test('resets to 1 on new day', () {
      final yesterdayKey = ClipboardQuota.dateKey(DateTime(2026, 7, 4));
      expect(ClipboardQuota.nextCount(lastDate: yesterdayKey, count: 3, now: noon), 1);
    });
  });
}
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `cd cross_drop && flutter test test/clipboard_quota_test.dart`
Expected: FAIL — `entitlement_service.dart` 파일 없음 컴파일 에러

- [ ] **Step 3: 구현**

`cross_drop/lib/core/services/entitlement_service.dart` 생성:

```dart
import 'settings_service.dart';

/// Pure quota logic — no IO, fully unit-testable.
class ClipboardQuota {
  static const int freeDailyLimit = 3;

  static String dateKey(DateTime d) => '${d.year}-${d.month}-${d.day}';

  static bool canSend({
    required bool isPremium,
    required String lastDate,
    required int count,
    required DateTime now,
  }) {
    if (isPremium) return true;
    if (lastDate != dateKey(now)) return true;
    return count < freeDailyLimit;
  }

  static int nextCount({
    required String lastDate,
    required int count,
    required DateTime now,
  }) {
    return lastDate == dateKey(now) ? count + 1 : 1;
  }
}

/// Single gateway for premium entitlement checks.
/// This round: backed by a local debug toggle in settings.
/// Later: swap internals for in_app_purchase verification.
class EntitlementService {
  EntitlementService(this._settingsService);

  final SettingsService _settingsService;

  bool get isPremium => _settingsService.settings.isPremium;

  bool canSendClipboard({DateTime? now}) {
    final s = _settingsService.settings;
    return ClipboardQuota.canSend(
      isPremium: s.isPremium,
      lastDate: s.clipboardSendDate,
      count: s.clipboardSendCount,
      now: now ?? DateTime.now(),
    );
  }

  Future<void> recordClipboardSend({DateTime? now}) async {
    final s = _settingsService.settings;
    if (s.isPremium) return;
    final at = now ?? DateTime.now();
    await _settingsService.updateSettings(s.copyWith(
      clipboardSendCount: ClipboardQuota.nextCount(
        lastDate: s.clipboardSendDate,
        count: s.clipboardSendCount,
        now: at,
      ),
      clipboardSendDate: ClipboardQuota.dateKey(at),
    ));
  }
}
```

- [ ] **Step 4: 테스트 통과 확인**

Run: `cd cross_drop && flutter test test/clipboard_quota_test.dart`
Expected: `All tests passed!`

- [ ] **Step 5: Commit**

```bash
git add cross_drop/lib/core/services/entitlement_service.dart cross_drop/test/clipboard_quota_test.dart
git commit -m "feat: add EntitlementService with free-tier clipboard quota"
```

---

### Task 7: transfer_server에 POST /clipboard 엔드포인트

**Files:**
- Modify: `cross_drop/lib/core/network/transfer_server.dart`

- [ ] **Step 1: 콜백 타입과 필드 추가**

`transfer_server.dart` 상단 typedef 블록(10-13행 근처)에 추가:

```dart
typedef ClipboardReceiveHandler = Future<bool> Function(Device sender, String text);
```

`TransferServer` 클래스의 `onTransferProgress` 필드 선언 다음 줄에 추가:

```dart
  ClipboardReceiveHandler? onClipboardReceived;
```

- [ ] **Step 2: 라우트 추가**

`_handleRequest`의 라우팅 체인에서 `/transfer/.../file` 분기 뒤, 마지막 `else` 앞에 추가:

```dart
      } else if (method == 'POST' && path == '/clipboard') {
        await _handleClipboard(request);
```

- [ ] **Step 3: 핸들러 구현**

`_handleFileUpload` 메서드 아래에 추가:

```dart
  Future<void> _handleClipboard(HttpRequest request) async {
    final body = await utf8.decoder.bind(request).join();
    final json = jsonDecode(body) as Map<String, dynamic>;

    final senderJson = json['sender'] as Map<String, dynamic>?;
    final text = json['text'] as String? ?? '';

    if (senderJson == null || text.isEmpty) {
      request.response.statusCode = HttpStatus.badRequest;
      request.response.write(jsonEncode({'status': 'invalid'}));
      return;
    }

    final sender = Device.fromJson(senderJson);
    final accepted = await onClipboardReceived?.call(sender, text) ?? false;

    if (accepted) {
      request.response.statusCode = HttpStatus.ok;
      request.response.write(jsonEncode({'status': 'accepted'}));
    } else {
      request.response.statusCode = HttpStatus.forbidden;
      request.response.write(jsonEncode({'status': 'rejected'}));
    }
  }
```

- [ ] **Step 4: 분석 + Commit**

Run: `cd cross_drop && flutter analyze`
Expected: 새 이슈 없음

```bash
git add cross_drop/lib/core/network/transfer_server.dart
git commit -m "feat: add POST /clipboard endpoint to transfer server"
```

---

### Task 8: ClipboardSyncService (루프방지 + 송수신 + 히스토리 + 감시)

**Files:**
- Create: `cross_drop/lib/core/services/clipboard_sync_service.dart`
- Test: `cross_drop/test/clipboard_loop_guard_test.dart`

- [ ] **Step 1: 루프 방지 실패 테스트 작성**

`cross_drop/test/clipboard_loop_guard_test.dart` 생성:

```dart
import 'package:flutter_test/flutter_test.dart';
import 'package:cross_drop/core/services/clipboard_sync_service.dart';

void main() {
  group('ClipboardLoopGuard', () {
    test('propagates new text', () {
      final guard = ClipboardLoopGuard();
      expect(guard.shouldPropagate('hello'), true);
    });

    test('does not propagate text just received from remote', () {
      final guard = ClipboardLoopGuard();
      guard.markExternal('from remote');
      expect(guard.shouldPropagate('from remote'), false);
    });

    test('propagates different text after remote text', () {
      final guard = ClipboardLoopGuard();
      guard.markExternal('from remote');
      expect(guard.shouldPropagate('typed locally'), true);
    });

    test('never propagates empty text', () {
      final guard = ClipboardLoopGuard();
      expect(guard.shouldPropagate(''), false);
    });
  });
}
```

- [ ] **Step 2: 테스트 실패 확인**

Run: `cd cross_drop && flutter test test/clipboard_loop_guard_test.dart`
Expected: FAIL — 파일 없음 컴파일 에러

- [ ] **Step 3: 서비스 구현**

`cross_drop/lib/core/services/clipboard_sync_service.dart` 생성:

```dart
import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:clipboard_watcher/clipboard_watcher.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import '../models/device.dart';
import 'device_service.dart';
import 'entitlement_service.dart';
import 'settings_service.dart';

enum ClipboardSendResult { sent, rejected, quotaExceeded, failed }

/// Prevents infinite sync loops: text we just applied from a remote device
/// (or just broadcast ourselves) must not be re-broadcast when the local
/// clipboard-change event fires for it.
class ClipboardLoopGuard {
  String? _lastExternalText;

  void markExternal(String text) {
    _lastExternalText = text;
  }

  bool shouldPropagate(String text) {
    if (text.isEmpty) return false;
    return text != _lastExternalText;
  }
}

class ClipboardHistoryEntry {
  final String text;
  final String deviceName;
  final DateTime timestamp;

  ClipboardHistoryEntry({
    required this.text,
    required this.deviceName,
    required this.timestamp,
  });

  Map<String, dynamic> toJson() => {
        'text': text,
        'deviceName': deviceName,
        'timestamp': timestamp.millisecondsSinceEpoch,
      };

  factory ClipboardHistoryEntry.fromJson(Map<String, dynamic> json) {
    return ClipboardHistoryEntry(
      text: json['text'] as String? ?? '',
      deviceName: json['deviceName'] as String? ?? '',
      timestamp:
          DateTime.fromMillisecondsSinceEpoch(json['timestamp'] as int? ?? 0),
    );
  }
}

/// Asks the UI layer to confirm a clipboard receive from an unknown device.
typedef ClipboardReceivePrompt = Future<bool> Function(Device sender, String text);

class ClipboardSyncService with ClipboardListener {
  ClipboardSyncService({required this.entitlementService});

  final EntitlementService entitlementService;
  final loopGuard = ClipboardLoopGuard();

  ClipboardReceivePrompt? onReceivePrompt;
  List<Device> Function()? onlineDevices;

  static const int _maxHistory = 20;
  final _history = <ClipboardHistoryEntry>[];
  final _historyController =
      StreamController<List<ClipboardHistoryEntry>>.broadcast();

  bool _watching = false;

  List<ClipboardHistoryEntry> get history => List.unmodifiable(_history);
  Stream<List<ClipboardHistoryEntry>> get historyStream =>
      _historyController.stream;

  static bool get supportsAutoSync =>
      Platform.isWindows || Platform.isMacOS || Platform.isLinux;

  // ---- Receiving ----

  /// Wired to TransferServer.onClipboardReceived.
  Future<bool> handleIncoming(Device sender, String text) async {
    final settings = SettingsService.instance.settings;
    if (!settings.clipboardReceiveEnabled) return false;

    var allowed = settings.clipboardAllowedDeviceIds.contains(sender.id);
    if (!allowed) {
      allowed = await onReceivePrompt?.call(sender, text) ?? false;
    }
    if (!allowed) return false;

    loopGuard.markExternal(text);
    await Clipboard.setData(ClipboardData(text: text));
    await _addHistory(ClipboardHistoryEntry(
      text: text,
      deviceName: sender.name,
      timestamp: DateTime.now(),
    ));
    return true;
  }

  // ---- Sending ----

  Future<ClipboardSendResult> sendTo(Device device, String text) async {
    if (!entitlementService.canSendClipboard()) {
      return ClipboardSendResult.quotaExceeded;
    }

    final currentDevice = await DeviceService.getCurrentDevice();
    try {
      final client = HttpClient()
        ..connectionTimeout = const Duration(seconds: 3);
      final request = await client.postUrl(
        Uri.parse('http://${device.ip}:53318/clipboard'),
      );
      request.headers.contentType = ContentType.json;
      request.write(jsonEncode({
        'sender': currentDevice.toJson(),
        'text': text,
        'timestamp': DateTime.now().millisecondsSinceEpoch,
      }));

      final response = await request.close();
      await response.drain<void>();

      if (response.statusCode == HttpStatus.ok) {
        await entitlementService.recordClipboardSend();
        return ClipboardSendResult.sent;
      }
      if (response.statusCode == HttpStatus.forbidden) {
        return ClipboardSendResult.rejected;
      }
      return ClipboardSendResult.failed;
    } catch (_) {
      return ClipboardSendResult.failed;
    }
  }

  // ---- Auto sync (premium, desktop only) ----

  /// (Re)evaluates whether the clipboard watcher should run.
  /// Call on startup and whenever settings change.
  void syncWatchState() {
    final settings = SettingsService.instance.settings;
    final shouldWatch = supportsAutoSync &&
        entitlementService.isPremium &&
        settings.clipboardAutoSync;
    if (shouldWatch && !_watching) {
      _watching = true;
      clipboardWatcher.addListener(this);
      clipboardWatcher.start();
    } else if (!shouldWatch && _watching) {
      _stopWatching();
    }
  }

  void _stopWatching() {
    _watching = false;
    clipboardWatcher.removeListener(this);
    clipboardWatcher.stop();
  }

  @override
  void onClipboardChanged() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text ?? '';
    if (!loopGuard.shouldPropagate(text)) return;
    // Mark before sending so repeated change events for the same text
    // don't trigger duplicate broadcasts.
    loopGuard.markExternal(text);

    final devices = onlineDevices?.call() ?? const <Device>[];
    for (final device in devices) {
      await sendTo(device, text);
    }
  }

  // ---- History persistence ----

  Future<void> loadHistory() async {
    try {
      final file = await _historyFile();
      if (!await file.exists()) return;
      final list = jsonDecode(await file.readAsString()) as List;
      _history
        ..clear()
        ..addAll(list.map(
            (e) => ClipboardHistoryEntry.fromJson(e as Map<String, dynamic>)));
      _historyController.add(history);
    } catch (_) {}
  }

  Future<void> _addHistory(ClipboardHistoryEntry entry) async {
    _history.insert(0, entry);
    if (_history.length > _maxHistory) {
      _history.removeRange(_maxHistory, _history.length);
    }
    if (!_historyController.isClosed) {
      _historyController.add(history);
    }
    try {
      final file = await _historyFile();
      await file.writeAsString(
          jsonEncode(_history.map((e) => e.toJson()).toList()));
    } catch (_) {}
  }

  Future<File> _historyFile() async {
    final dir = await getApplicationSupportDirectory();
    return File('${dir.path}/crossdrop_clipboard_history.json');
  }

  void dispose() {
    if (_watching) _stopWatching();
    _historyController.close();
  }
}
```

- [ ] **Step 4: 테스트 통과 + 분석 확인**

Run: `cd cross_drop && flutter test test/clipboard_loop_guard_test.dart && flutter analyze`
Expected: `All tests passed!`, 새 이슈 없음

- [ ] **Step 5: Commit**

```bash
git add cross_drop/lib/core/services/clipboard_sync_service.dart cross_drop/test/clipboard_loop_guard_test.dart
git commit -m "feat: add ClipboardSyncService with loop guard, history, auto-sync"
```

---

### Task 9: Providers 등록 + SettingsNotifier 메서드

**Files:**
- Modify: `cross_drop/lib/core/providers/providers.dart`

- [ ] **Step 1: import 추가**

파일 상단 import 블록에 추가:

```dart
import '../services/clipboard_sync_service.dart';
import '../services/entitlement_service.dart';
```

- [ ] **Step 2: SettingsNotifier에 메서드 추가**

`SettingsNotifier` 클래스의 `setDarkMode` 아래에 추가:

```dart
  Future<void> setPremium(bool value) async {
    await SettingsService.instance
        .updateSettings(SettingsService.instance.settings.copyWith(isPremium: value));
    state = SettingsService.instance.settings;
  }

  Future<void> setClipboardReceiveEnabled(bool value) async {
    await SettingsService.instance.updateSettings(
        SettingsService.instance.settings.copyWith(clipboardReceiveEnabled: value));
    state = SettingsService.instance.settings;
  }

  Future<void> setClipboardAutoSync(bool value) async {
    await SettingsService.instance.updateSettings(
        SettingsService.instance.settings.copyWith(clipboardAutoSync: value));
    state = SettingsService.instance.settings;
  }

  Future<void> addClipboardAllowedDevice(String deviceId) async {
    final current = SettingsService.instance.settings;
    if (current.clipboardAllowedDeviceIds.contains(deviceId)) return;
    await SettingsService.instance.updateSettings(current.copyWith(
        clipboardAllowedDeviceIds: [...current.clipboardAllowedDeviceIds, deviceId]));
    state = SettingsService.instance.settings;
  }
```

- [ ] **Step 3: 프로바이더 추가**

파일 끝에 추가:

```dart
// Entitlement (premium gate) Provider
final entitlementServiceProvider = Provider<EntitlementService>((ref) {
  return EntitlementService(SettingsService.instance);
});

// Clipboard Sync Service Provider
final clipboardSyncServiceProvider = Provider<ClipboardSyncService>((ref) {
  final service =
      ClipboardSyncService(entitlementService: ref.watch(entitlementServiceProvider));
  ref.onDispose(() => service.dispose());
  return service;
});
```

- [ ] **Step 4: 분석 + Commit**

Run: `cd cross_drop && flutter analyze`
Expected: 새 이슈 없음

```bash
git add cross_drop/lib/core/providers/providers.dart
git commit -m "feat: wire clipboard sync and entitlement providers"
```

---

### Task 10: 설정 화면 — 클립보드 섹션 + 프리미엄 디버그 토글

**Files:**
- Modify: `cross_drop/lib/features/settings/settings_screen.dart`

- [ ] **Step 1: 클립보드 섹션 추가**

`build()`에서 `// Network Section` 주석 위(전송 섹션의 `const Divider(height: 32),` 다음)에 추가. `settings`는 이미 non-null 확정 구간이므로 새 변수 사용:

먼저 build 상단 변수 선언부(`final savePath = ...` 다음)에 추가:

```dart
    final clipboardReceive = settings?.clipboardReceiveEnabled ?? false;
    final clipboardAutoSync = settings?.clipboardAutoSync ?? false;
    final isPremium = settings?.isPremium ?? false;
```

섹션 위젯 (전송 섹션 Divider 다음에 삽입):

```dart
                // Clipboard Section
                const _SectionHeader(title: '클립보드 동기화'),
                SwitchListTile(
                  secondary: const Icon(Icons.content_paste),
                  title: const Text('클립보드 수신 허용'),
                  subtitle: const Text('다른 기기가 보낸 텍스트를 클립보드에 복사'),
                  value: clipboardReceive,
                  onChanged: (value) async {
                    await ref
                        .read(settingsProvider.notifier)
                        .setClipboardReceiveEnabled(value);
                  },
                ),
                if (Platform.isMacOS || Platform.isWindows || Platform.isLinux)
                  SwitchListTile(
                    secondary: const Icon(Icons.sync),
                    title: Row(
                      children: [
                        const Text('자동 동기화'),
                        const SizedBox(width: 8),
                        if (!isPremium) _premiumBadge(),
                      ],
                    ),
                    subtitle: const Text('복사하는 순간 허용된 기기로 자동 전송'),
                    value: isPremium && clipboardAutoSync,
                    onChanged: (value) async {
                      if (!isPremium) {
                        _showPremiumDialog();
                        return;
                      }
                      await ref
                          .read(settingsProvider.notifier)
                          .setClipboardAutoSync(value);
                      ref.read(clipboardSyncServiceProvider).syncWatchState();
                    },
                  ),
                ListTile(
                  leading: const Icon(Icons.history),
                  title: Row(
                    children: [
                      const Text('클립보드 히스토리'),
                      const SizedBox(width: 8),
                      if (!isPremium) _premiumBadge(),
                    ],
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () {
                    if (!isPremium) {
                      _showPremiumDialog();
                      return;
                    }
                    Navigator.of(context).push(MaterialPageRoute(
                        builder: (_) => const ClipboardHistoryScreen()));
                  },
                ),

                const Divider(height: 32),
```

- [ ] **Step 2: 헬퍼 메서드 추가**

`_showHelpDialog()` 아래에 추가:

```dart
  Widget _premiumBadge() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: AppColors.primary100,
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        'PRO',
        style: TextStyle(
          fontSize: 10,
          fontWeight: FontWeight.bold,
          color: AppColors.primary600,
        ),
      ),
    );
  }

  void _showPremiumDialog() {
    showDialog(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('CrossDrop Pro'),
        content: const Text(
          '자동 동기화와 클립보드 히스토리는 Pro 기능입니다.\n\n'
          '• 복사하는 순간 모든 기기로 자동 동기화\n'
          '• 최근 클립보드 20개 히스토리\n'
          '• 무제한 수동 전송 (무료: 하루 3회)',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('닫기'),
          ),
        ],
      ),
    );
  }
```

- [ ] **Step 3: 프리미엄 디버그 토글 (버전 항목 7번 탭)**

상태 필드를 `_SettingsScreenState` 상단에 추가:

```dart
  int _versionTapCount = 0;
```

기존 버전 ListTile(정보 섹션의 `const ListTile(leading: Icon(Icons.info), ...)`)을 다음으로 교체 (`const` 제거):

```dart
                ListTile(
                  leading: const Icon(Icons.info),
                  title: const Text('버전'),
                  subtitle: Text(isPremium ? '1.0.0 (Pro)' : '1.0.0'),
                  onTap: () async {
                    _versionTapCount++;
                    if (_versionTapCount >= 7) {
                      _versionTapCount = 0;
                      final next = !isPremium;
                      await ref.read(settingsProvider.notifier).setPremium(next);
                      ref.read(clipboardSyncServiceProvider).syncWatchState();
                      if (mounted) {
                        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                            content: Text(next
                                ? 'Pro 모드 활성화 (디버그)'
                                : 'Pro 모드 비활성화 (디버그)')));
                      }
                    }
                  },
                ),
```

- [ ] **Step 4: import 추가**

파일 상단에 추가:

```dart
import '../clipboard/clipboard_history_screen.dart';
```

(이 시점에는 해당 파일이 아직 없어 analyze가 실패한다 — Task 11에서 생성 후 통과. Task 10과 11은 연달아 실행할 것)

- [ ] **Step 5: Commit은 Task 11과 함께**

---

### Task 11: 클립보드 히스토리 화면

**Files:**
- Create: `cross_drop/lib/features/clipboard/clipboard_history_screen.dart`

- [ ] **Step 1: 화면 구현**

```dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';
import '../../core/providers/providers.dart';
import '../../core/services/clipboard_sync_service.dart';

class ClipboardHistoryScreen extends ConsumerWidget {
  const ClipboardHistoryScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final service = ref.watch(clipboardSyncServiceProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('클립보드 히스토리')),
      body: StreamBuilder<List<ClipboardHistoryEntry>>(
        stream: service.historyStream,
        initialData: service.history,
        builder: (context, snapshot) {
          final entries = snapshot.data ?? const <ClipboardHistoryEntry>[];
          if (entries.isEmpty) {
            return const Center(
              child: Text('아직 받은 클립보드가 없습니다.\n다른 기기에서 클립보드를 보내보세요.',
                  textAlign: TextAlign.center),
            );
          }
          return ListView.separated(
            itemCount: entries.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (context, index) {
              final entry = entries[index];
              return ListTile(
                leading: const Icon(Icons.content_paste),
                title: Text(
                  entry.text,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                subtitle: Text(
                    '${entry.deviceName} • ${DateFormat('M/d HH:mm').format(entry.timestamp)}'),
                trailing: const Icon(Icons.copy, size: 18),
                onTap: () async {
                  await Clipboard.setData(ClipboardData(text: entry.text));
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('클립보드에 복사되었습니다')));
                  }
                },
              );
            },
          );
        },
      ),
    );
  }
}
```

- [ ] **Step 2: 분석 확인 (Task 10 변경 포함)**

Run: `cd cross_drop && flutter analyze`
Expected: 새 이슈 없음 (Task 10의 import 에러 해소 확인)

- [ ] **Step 3: Task 10+11 함께 Commit**

```bash
git add cross_drop/lib/features/settings/settings_screen.dart cross_drop/lib/features/clipboard/clipboard_history_screen.dart
git commit -m "feat: add clipboard settings section, premium gate UI, history screen"
```

---

### Task 12: 홈 화면 — 배선 + 클립보드 보내기 + 수신 다이얼로그

**Files:**
- Modify: `cross_drop/lib/features/home/home_screen.dart`

- [ ] **Step 1: import 추가**

파일 상단에 추가:

```dart
import 'package:flutter/services.dart';
import '../../core/services/clipboard_sync_service.dart';
```

- [ ] **Step 2: `_initServices()`에 배선 추가**

`await webServer.start(currentDevice);` (약 139행) 다음에 추가:

```dart
    // Wire clipboard sync
    final clipboardService = ref.read(clipboardSyncServiceProvider);
    transferServer.onClipboardReceived = (sender, text) async {
      final accepted = await clipboardService.handleIncoming(sender, text);
      if (accepted && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content: Text('${sender.name}의 클립보드를 받았습니다')));
      }
      return accepted;
    };
    clipboardService.onReceivePrompt = _showClipboardReceiveDialog;
    clipboardService.onlineDevices =
        () => ref.read(discoveryServiceProvider).devices;
    await clipboardService.loadHistory();
    clipboardService.syncWatchState();
```

- [ ] **Step 3: 수신 확인 다이얼로그 구현**

`_initServices()` 메서드 아래에 추가:

```dart
  Future<bool> _showClipboardReceiveDialog(Device sender, String text) async {
    if (!mounted) return false;
    bool alwaysAllow = false;
    final preview = text.length > 100 ? '${text.substring(0, 100)}…' : text;

    final result = await showDialog<bool>(
      context: context,
      builder: (context) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text('${sender.name}의 클립보드'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Theme.of(context).colorScheme.surfaceContainerHighest,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(preview),
              ),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('이 기기 항상 허용'),
                value: alwaysAllow,
                onChanged: (v) => setDialogState(() => alwaysAllow = v ?? false),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text('거절'),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: const Text('클립보드에 복사'),
            ),
          ],
        ),
      ),
    );

    if (result == true && alwaysAllow) {
      await ref
          .read(settingsProvider.notifier)
          .addClipboardAllowedDevice(sender.id);
    }
    return result ?? false;
  }
```

- [ ] **Step 4: 클립보드 보내기 액션 구현**

`_showClipboardReceiveDialog` 아래에 추가:

```dart
  Future<void> _sendClipboard() async {
    final devices = ref.read(discoveryServiceProvider).devices;
    if (devices.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('주변에 발견된 기기가 없습니다')));
      return;
    }

    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text ?? '';
    if (text.isEmpty) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('클립보드에 텍스트가 없습니다')));
      }
      return;
    }

    if (!mounted) return;
    final target = devices.length == 1
        ? devices.first
        : await showDialog<Device>(
            context: context,
            builder: (context) => SimpleDialog(
              title: const Text('클립보드를 보낼 기기'),
              children: devices
                  .map((d) => SimpleDialogOption(
                        onPressed: () => Navigator.of(context).pop(d),
                        child: Text('${d.platform.icon} ${d.name}'),
                      ))
                  .toList(),
            ),
          );
    if (target == null || !mounted) return;

    final result =
        await ref.read(clipboardSyncServiceProvider).sendTo(target, text);
    if (!mounted) return;

    switch (result) {
      case ClipboardSendResult.sent:
        ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('${target.name}(으)로 클립보드를 보냈습니다')));
      case ClipboardSendResult.rejected:
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('상대 기기가 클립보드 수신을 거절했습니다')));
      case ClipboardSendResult.quotaExceeded:
        showDialog(
          context: context,
          builder: (context) => AlertDialog(
            title: const Text('무료 전송 한도 도달'),
            content: const Text(
                '무료 플랜은 클립보드 전송이 하루 3회입니다.\nPro로 업그레이드하면 무제한 전송과 자동 동기화를 사용할 수 있습니다.'),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(),
                child: const Text('확인'),
              ),
            ],
          ),
        );
      case ClipboardSendResult.failed:
        ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('클립보드 전송에 실패했습니다')));
    }
  }
```

- [ ] **Step 5: AppBar에 액션 버튼 추가**

`home_screen.dart`의 `build()` 안 `AppBar`를 찾아 `actions` 리스트의 첫 항목으로 추가 (actions가 없으면 생성):

```dart
          IconButton(
            icon: const Icon(Icons.content_paste_go),
            tooltip: '클립보드 보내기',
            onPressed: _sendClipboard,
          ),
```

- [ ] **Step 6: 분석 + 전체 테스트**

Run: `cd cross_drop && flutter analyze && flutter test`
Expected: 새 이슈 없음, 모든 테스트 통과 (기존 `widget_test.dart`가 원래 실패 상태라면 그 실패는 무시하되 기록)

- [ ] **Step 7: Commit**

```bash
git add cross_drop/lib/features/home/home_screen.dart
git commit -m "feat: add clipboard send action and receive dialog to home screen"
```

---

### Task 13: macOS 수동 검증 + 마무리

**Files:** 없음 (검증만)

- [ ] **Step 1: macOS 실행 회귀 확인**

Run: `cd cross_drop && flutter run -d macos`

수동 체크 (실행 후):
- 앱 정상 기동, 홈 화면에 클립보드 아이콘 표시
- 설정 → "클립보드 동기화" 섹션 표시, 수신 허용 토글 동작
- 설정 → 버전 7번 탭 → "Pro 모드 활성화 (디버그)" 스낵바 → 자동 동기화 토글 활성화 가능
- 클립보드 히스토리 화면 진입 (빈 상태 문구 확인)
- 기존 기능: QR 화면, 설정 저장경로 표시 정상

- [ ] **Step 2: 두 인스턴스 로컬 E2E (가능한 경우)**

macOS 앱 + iPhone(또는 두 번째 기기)에서:
- 수동 클립보드 전송 → 수신 다이얼로그 → 수락 → 붙여넣기 확인
- "항상 허용" 체크 후 재전송 → 다이얼로그 없이 자동 반영 확인
- 무료 상태에서 4회 전송 → 4회째 한도 다이얼로그 확인

- [ ] **Step 3: 발견된 문제 수정 후 최종 커밋**

```bash
git add -A
git commit -m "fix: address issues found in manual macOS verification"
```

(수정 사항 없으면 생략)

- [ ] **Step 4: Windows 검증 안내**

사용자에게 `docs/windows-build-checklist.md`를 Windows PC에서 수행하도록 안내. 저장소를 GitHub 등 원격에 push해야 Windows PC에서 clone 가능 — push 여부는 사용자에게 확인.

---

## Self-Review 결과

- **스펙 커버리지**: reusePort(T1), 저장경로 UI(이미 데스크톱 동작 확인 — T2에서 표시 버그만 수정), 플랫폼 가드(감사 결과 gal/permission_handler 모두 기존 가드 존재 — 추가 작업 불필요로 판단, 스펙 항목 3 충족), 빌드 체크리스트(T3), ClipboardSyncService(T8), POST /clipboard(T7), EntitlementService(T6), 무료 게이트(T6/T12), opt-in(T5/T10/T12), 히스토리(T8/T11), 루프 방지(T8), 단위 테스트(T5/T6/T8) — 전부 커버.
- **플레이스홀더**: 없음.
- **타입 일관성**: `ClipboardSendResult`(T8 정의, T12 사용), `syncWatchState()`(T8 정의, T10/T12 호출), `handleIncoming`(T8 정의, T12 배선), `addClipboardAllowedDevice`(T9 정의, T12 호출), `ClipboardHistoryEntry`(T8 정의, T11 사용) — 일치 확인.
