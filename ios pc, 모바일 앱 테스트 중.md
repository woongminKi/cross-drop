# Cross Drop - iOS/PC/모바일 앱 테스트 기록

## 테스트 환경
- **macOS**: MacBook Pro (172.20.10.2)
- **iOS**: iPhone - iOS 핫스팟 호스트 (172.20.10.1)
- **네트워크**: iPhone 개인용 핫스팟

---

## 1. iOS 빌드 과정

### 1.1 사전 준비
```bash
# 의존성 설치
flutter pub get

# iOS Pod 설치 (iOS 15.5 필요)
cd ios && pod install --repo-update
```

### 1.2 Podfile 수정
`mobile_scanner` 플러그인이 iOS 15.5 이상을 요구하여 Podfile 수정:
```ruby
# ios/Podfile
platform :ios, '15.5'
```

### 1.3 Xcode에서 빌드
1. `open ios/Runner.xcworkspace`
2. Runner 프로젝트 > Signing & Capabilities
3. Team에서 Apple ID 선택
4. iPhone 연결 후 타겟 선택
5. Run (▶️) 버튼 클릭

### 1.4 개발자 인증서 신뢰 설정
iPhone에서 앱 첫 실행 시 "신뢰하지 않는 개발자" 오류 발생:
- **설정** → **일반** → **VPN 및 기기 관리**
- 개발자 앱에서 Apple ID 선택 → **신뢰** 탭

---

## 2. 발견된 문제 및 해결

### 2.1 IP 주소 감지 오류

**문제**: 앱이 잘못된 네트워크 인터페이스의 IP를 표시
- iPhone: 192.0.0.2 (잘못됨)
- MacBook: 10.20.161.135 (잘못됨)

**원인**: `_getLocalIp()` 함수가 첫 번째 발견되는 IP를 반환

**해결** (`lib/core/services/device_service.dart`):
```dart
static Future<String> _getLocalIp() async {
  // 가상 인터페이스 제외 (vmnet, docker 등)
  // Link-local 주소 제외 (169.254.x.x)
  // iPhone 핫스팟 (172.20.10.x) 우선 감지
  // 일반 사설 네트워크 우선순위 적용
}
```

### 2.2 UDP 브로드캐스트 주소 오류

**문제**: iPhone 핫스팟에서 기기 발견 안 됨

**원인**:
- iPhone 핫스팟은 /28 서브넷 사용 (255.255.255.240)
- 올바른 브로드캐스트: `172.20.10.15`
- 기존 코드가 계산한 값: `172.20.10.255` (잘못됨)

**해결** (`lib/core/network/discovery_service.dart`):
```dart
String _getBroadcastAddress(String ip) {
  // iPhone hotspot uses 172.20.10.x with /28 subnet
  if (first == 172 && second == 20 && third == 10) {
    return '172.20.10.15';
  }
  return '${parts[0]}.${parts[1]}.${parts[2]}.255';
}
```

### 2.3 iOS 핫스팟 UDP 제한

**문제**: 브로드캐스트 주소 수정 후에도 기기 발견 안 됨

**원인**: iOS가 핫스팟에서 UDP 브로드캐스트를 제한함

**해결**: HTTP 기반 기기 발견 추가

#### transfer_server.dart에 엔드포인트 추가:
```dart
// GET /device/info
Future<void> _handleDeviceInfo(HttpRequest request) async {
  request.response.write(jsonEncode({
    'type': 'device_info',
    'device': _currentDevice!.toJson(),
  }));
}
```

#### discovery_service.dart에 HTTP 폴링 추가:
```dart
Future<void> _httpDiscovery() async {
  // iPhone hotspot (172.20.10.x/28) 범위 스캔
  for (int i = 1; i <= 14; i++) {
    _tryHttpDiscovery('172.20.10.$i');
  }
}

Future<void> _tryHttpDiscovery(String targetIp) async {
  final request = await _httpClient.getUrl(
    Uri.parse('http://$targetIp:53318/device/info'),
  );
  // ... 응답 처리
}
```

---

## 3. Android vs iOS 핫스팟 비교

| 항목 | Android 테더링 | iOS 핫스팟 |
|------|---------------|-----------|
| 서브넷 | /24 (254개 호스트) | /28 (14개 호스트) |
| IP 범위 | 192.168.x.1-254 | 172.20.10.1-14 |
| 브로드캐스트 주소 | 192.168.x.255 | 172.20.10.15 |
| UDP 브로드캐스트 | **허용** | **제한적** |
| 기기 간 통신 | 자유로움 | 격리될 수 있음 |

### iOS가 더 제한적인 이유
1. **보안**: 핫스팟에서 기기 간 직접 통신 제한
2. **배터리**: UDP 브로드캐스트 수신이 배터리 소모
3. **네트워크 격리**: 연결된 기기들의 직접 통신 제한

---

## 4. 수정된 파일 목록

| 파일 | 수정 내용 |
|------|----------|
| `ios/Podfile` | iOS 최소 버전 15.5로 변경 |
| `lib/core/services/device_service.dart` | IP 감지 로직 개선 |
| `lib/core/network/discovery_service.dart` | 브로드캐스트 주소 수정, HTTP 발견 추가 |
| `lib/core/network/transfer_server.dart` | `/device/info` 엔드포인트 추가 |
| `lib/features/home/home_screen.dart` | transfer server에 현재 기기 정보 설정 |

---

## 5. 테스트 명령어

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

### HTTP 엔드포인트 테스트
```bash
# macOS 기기 정보 확인
curl http://172.20.10.2:53318/device/info

# iPhone 기기 정보 확인
curl http://172.20.10.1:53318/device/info
```

---

## 6. 현재 상태

- [x] macOS 빌드 성공
- [x] iOS 빌드 성공
- [x] IP 감지 수정 완료
- [x] UDP 브로드캐스트 주소 수정 완료
- [x] HTTP 기반 기기 발견 추가
- [ ] iOS 핫스팟에서 기기 발견 테스트 중

---

## 7. 다음 단계

1. iPhone에 최신 버전 앱 설치 (Xcode Run)
2. 주변 기기 발견 확인
3. 파일 전송 테스트
4. 일반 WiFi 환경에서도 테스트
