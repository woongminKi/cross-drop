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
> 아웃바운드 트래픽은 Windows 기본값으로 허용되므로 인바운드 규칙만 추가하면 된다.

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
