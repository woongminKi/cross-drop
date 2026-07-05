# Cross Drop - 맥북, 아이폰 이미지 통신 테스트

## 테스트 환경
- **macOS**: MacBook Pro (172.30.1.63)
- **iOS**: iPhone (172.30.1.92)
- **날짜**: 2026-01-22

---

## 1. iOS 사진 앱 저장 기능 추가

### 1.1 문제
- iOS에서 파일을 받으면 앱 내부 폴더(`/var/mobile/Containers/...`)에 저장됨
- 사용자가 사진 앱에서 확인할 수 없음

### 1.2 해결
`lib/core/network/transfer_server.dart` 수정:
```dart
// 기존: Android에서만 갤러리 저장
if (Platform.isAndroid && isMedia) {

// 변경: iOS에서도 갤러리(사진 앱) 저장
if ((Platform.isAndroid || Platform.isIOS) && isMedia) {
```

### 1.3 iOS 권한 추가
`ios/Runner/Info.plist`에 사진 라이브러리 권한 추가:
```xml
<key>NSPhotoLibraryAddUsageDescription</key>
<string>전송받은 사진과 비디오를 사진 앱에 저장하기 위해 접근 권한이 필요합니다.</string>
<key>NSPhotoLibraryUsageDescription</key>
<string>사진과 비디오를 선택하여 전송하기 위해 접근 권한이 필요합니다.</string>
```

### 1.4 설정 화면 수정
`lib/features/settings/settings_screen.dart` 수정:
- iOS에서 저장 위치를 "사진 앱 (이미지/비디오)" 로 표시
- 폴더 선택 버튼 비활성화 (iOS에서는 사진 앱에 자동 저장)

---

## 2. 기기 이름 동기화 문제 해결

### 2.1 문제
- 아이폰에서 기기 이름을 "하이"로 변경해도 맥북에서는 "iOS Device"로 표시됨
- 또는 이름이 깜빡거리면서 변경됨

### 2.2 원인
- **UDP 브로드캐스트**: `discoveryService`의 `_currentDevice`가 업데이트되지 않음
- **HTTP `/device/info`**: `transferServer`의 `_currentDevice`만 업데이트됨
- 두 소스에서 다른 이름이 전송되어 깜빡거림 발생

### 2.3 해결

#### settings_screen.dart 수정
이름 변경 시 `transferServer`와 `discoveryService` 모두 업데이트:
```dart
if (result != null && result.isNotEmpty && result != currentName) {
  await ref.read(settingsProvider.notifier).setDeviceName(result);

  // Update transferServer and discoveryService with new device info
  final updatedDevice = await ref.read(currentDeviceProvider.future);
  ref.read(transferServerProvider).setCurrentDevice(updatedDevice);
  ref.read(discoveryServiceProvider).updateCurrentDevice(updatedDevice);

  // ...
}
```

#### home_screen.dart 수정
앱 시작 시 `discoveryService`에도 설정의 기기 이름 반영:
```dart
// Get current device info first
final currentDevice = await ref.read(currentDeviceProvider.future);

// Set current device on transfer server for HTTP discovery
transferServer.setCurrentDevice(currentDevice);

await discoveryService.start();
// Update discovery service with settings device name
discoveryService.updateCurrentDevice(currentDevice);

await transferServer.start();
```

#### discovery_service.dart 수정
발견된 기기 정보를 주기적으로 HTTP로 새로고침:
```dart
// _broadcastPresence() 내부에 추가
await _refreshDiscoveredDevices();

// 새 메서드 추가
Future<void> _refreshDiscoveredDevices() async {
  for (final device in _discoveredDevices.values.toList()) {
    _tryHttpDiscovery(device.ip);
  }
}

// _addDevice() 수정 - 이름 변경 감지
void _addDevice(Device device) {
  final existingDevice = _discoveredDevices[device.id];
  final isNew = existingDevice == null;
  final isNewer = existingDevice != null && device.lastSeen.isAfter(existingDevice.lastSeen);
  final hasNameChanged = existingDevice != null && existingDevice.name != device.name;

  if (isNew || isNewer || hasNameChanged) {
    _discoveredDevices[device.id] = device;
    // ...
  }
}
```

---

## 3. iOS 사진 앱에서 파일 선택 기능 추가

### 3.1 문제
- iOS에서 파일 전송 시 FilePicker만 사용 가능
- 사진 앱에서 직접 이미지/비디오 선택 불가

### 3.2 해결

#### pubspec.yaml에 패키지 추가
```yaml
image_picker: ^1.1.2
```

#### home_screen.dart 수정
iOS에서 파일 선택 시 옵션 표시:
```dart
Future<void> _selectAndSendFiles(Device? targetDevice) async {
  if (Platform.isIOS) {
    // Show options for iOS: Photos or Files
    _showFileSourcePicker(targetDevice);
  } else {
    // Other platforms: use FilePicker directly
    _pickFilesAndSend(targetDevice);
  }
}

void _showFileSourcePicker(Device? targetDevice) {
  showModalBottomSheet(
    context: context,
    builder: (context) => SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          ListTile(
            leading: const Icon(Icons.photo_library),
            title: const Text('사진 앱에서 선택'),
            subtitle: const Text('사진 및 비디오'),
            onTap: () {
              Navigator.pop(context);
              _pickFromPhotos(targetDevice);
            },
          ),
          ListTile(
            leading: const Icon(Icons.folder),
            title: const Text('파일 앱에서 선택'),
            subtitle: const Text('모든 파일 형식'),
            onTap: () {
              Navigator.pop(context);
              _pickFilesAndSend(targetDevice);
            },
          ),
        ],
      ),
    ),
  );
}

Future<void> _pickFromPhotos(Device? targetDevice) async {
  final picker = ImagePicker();
  final pickedFiles = await picker.pickMultipleMedia();
  // ...
}
```

---

## 4. 수정된 파일 목록

| 파일 | 수정 내용 |
|------|----------|
| `ios/Runner/Info.plist` | 사진 라이브러리 권한 추가 |
| `lib/core/network/transfer_server.dart` | iOS에서도 사진 앱에 저장 |
| `lib/core/network/discovery_service.dart` | 기기 정보 주기적 새로고침, 이름 변경 감지 |
| `lib/features/settings/settings_screen.dart` | iOS 저장 위치 표시, 이름 변경 시 서비스 동기화 |
| `lib/features/home/home_screen.dart` | iOS 사진 앱 선택 기능, 앱 시작 시 기기 이름 동기화 |
| `pubspec.yaml` | `image_picker` 패키지 추가 |

---

## 5. 빌드 명령어

### macOS 앱 빌드 및 실행
```bash
flutter build macos --release
open build/macos/Build/Products/Release/cross_drop.app
```

### iOS 앱 빌드
```bash
flutter build ios --debug
# Xcode에서 Run 버튼으로 iPhone에 설치
```

---

## 6. 테스트 결과

- [x] macOS → iOS 이미지 전송 성공
- [x] iOS → macOS 이미지 전송 성공
- [x] iOS에서 받은 이미지가 사진 앱에 저장됨
- [x] iOS에서 사진 앱에서 이미지 선택하여 전송 가능
- [x] 기기 이름 변경 시 실시간 동기화됨
