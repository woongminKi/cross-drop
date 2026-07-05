# CrossDrop 디자인 시스템

## 1. 색상 팔레트

```css
:root {
  /* Primary */
  --primary-50: #E3F2FD;
  --primary-100: #BBDEFB;
  --primary-500: #2196F3;
  --primary-600: #1E88E5;
  --primary-700: #1976D2;

  /* Gray */
  --gray-50: #FAFAFA;
  --gray-100: #F5F5F5;
  --gray-200: #EEEEEE;
  --gray-400: #BDBDBD;
  --gray-600: #757575;
  --gray-800: #424242;
  --gray-900: #212121;

  /* Semantic */
  --success: #4CAF50;
  --warning: #FF9800;
  --error: #F44336;

  /* Background */
  --bg-primary: #FFFFFF;
  --bg-secondary: #F5F5F5;
  
  /* Dark Mode */
  --dark-bg: #121212;
  --dark-surface: #1E1E1E;
  --dark-text: #E0E0E0;
}
```

## 2. 타이포그래피 & 간격

```css
/* Typography */
--font-family: 'Pretendard', -apple-system, sans-serif;
--text-h1: 24px / 1.3 / 700;
--text-h2: 20px / 1.4 / 600;
--text-body: 16px / 1.5 / 400;
--text-caption: 14px / 1.4 / 400;
--text-small: 12px / 1.4 / 400;

/* Spacing */
--space-xs: 4px;
--space-sm: 8px;
--space-md: 16px;
--space-lg: 24px;
--space-xl: 32px;

/* Border Radius */
--radius-sm: 8px;
--radius-md: 12px;
--radius-lg: 16px;
--radius-full: 9999px;
```

---

## 3. 컴포넌트 명세

### DeviceCard

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| device | `Device` | required | 기기 정보 |
| isSelected | `bool` | false | 선택 상태 |
| onTap | `VoidCallback` | - | 탭 핸들러 |
| onLongPress | `VoidCallback` | - | 길게 누르기 |

**States**: default, hover, selected, disabled

**접근성**: `semanticsLabel: "${device.name}, ${device.platform}"`, 최소 터치 영역 48x48dp

---

### TransferProgressCard

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| session | `TransferSession` | required | 전송 세션 |
| onCancel | `VoidCallback` | - | 취소 핸들러 |

**States**: pending, transferring, completed, failed

**접근성**: 진행률 `liveRegion`으로 스크린리더 알림

---

### FileReceiveDialog

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| sender | `Device` | required | 발신 기기 |
| files | `List<FileMetadata>` | required | 파일 목록 |
| onAccept | `VoidCallback` | required | 수락 |
| onReject | `VoidCallback` | required | 거절 |

**접근성**: 자동 포커스, ESC로 거절

---

### ActionButton

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| label | `String` | required | 버튼 텍스트 |
| icon | `IconData?` | null | 아이콘 |
| variant | `primary/secondary/ghost` | primary | 스타일 |
| isLoading | `bool` | false | 로딩 상태 |
| onPressed | `VoidCallback?` | - | null이면 disabled |

---

## 4. 메인 화면 와이어프레임

```
┌─────────────────────────────────────┐
│  ≡  CrossDrop              ⚙️  [QR] │  ← AppBar
├─────────────────────────────────────┤
│                                     │
│   주변 기기 (3)                      │  ← Section Header
│  ┌─────────────────────────────────┐│
│  │ 📱  iPhone 15 Pro               ││
│  │     iOS • 192.168.1.12          ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 💻  MacBook Pro                 ││
│  │     macOS • 192.168.1.8         ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 🖥️  Windows Desktop             ││
│  │     Windows • 192.168.1.15      ││
│  └─────────────────────────────────┘│
│                                     │
│  ─────────────────────────────────  │
│                                     │
│   최근 전송                          │
│  ┌─────────────────────────────────┐│
│  │ 📄 report.pdf     →  MacBook    ││
│  │     2.4MB • 완료                 ││
│  └─────────────────────────────────┘│
│                                     │
├─────────────────────────────────────┤
│          ┌─────────────┐            │
│          │  📤 파일 전송 │            │  ← FAB
│          └─────────────┘            │
└─────────────────────────────────────┘
```

### 전송 진행 화면

```
┌─────────────────────────────────────┐
│  ←  파일 전송 중                     │
├─────────────────────────────────────┤
│                                     │
│         📱 → 💻                     │
│    iPhone  →  MacBook               │
│                                     │
│  ┌─────────────────────────────────┐│
│  │ 📷 photo.jpg                    ││
│  │ ████████████░░░░░░░░  65%       ││
│  │ 1.2MB / 1.8MB • 남은시간 5초     ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ 📄 document.pdf          ⏳ 대기 ││
│  └─────────────────────────────────┘│
│                                     │
│         [ 전송 취소 ]                │
│                                     │
└─────────────────────────────────────┘
```

### 수신 승인 다이얼로그

```
┌─────────────────────────────────────┐
│                                     │
│   📱 iPhone 15 Pro 에서             │
│      파일을 보내려고 합니다            │
│                                     │
│   ┌─────────────────────────────┐   │
│   │ 📷 photo.jpg      1.8MB     │   │
│   │ 📄 report.pdf     2.4MB     │   │
│   └─────────────────────────────┘   │
│          총 2개 파일, 4.2MB          │
│                                     │
│   ┌─────────┐    ┌─────────────┐   │
│   │  거절   │    │    수락     │   │
│   └─────────┘    └─────────────┘   │
│                                     │
└─────────────────────────────────────┘
```

---

## 5. 반응형 브레이크포인트

| 크기 | 너비 | 레이아웃 |
|------|------|----------|
| Mobile | < 600px | 1열, 하단 FAB |
| Tablet | 600-1024px | 2열 그리드 |
| Desktop | > 1024px | 사이드바 + 메인 영역 |
