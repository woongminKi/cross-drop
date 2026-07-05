# Todo 앱 디자인 시스템 및 컴포넌트 명세

---

## 1. 디자인 시스템 (Design System)

### 1.1 색상 팔레트 (Color Palette)

```css
:root {
  /* Primary Colors */
  --color-primary-50: #eff6ff;
  --color-primary-100: #dbeafe;
  --color-primary-200: #bfdbfe;
  --color-primary-300: #93c5fd;
  --color-primary-400: #60a5fa;
  --color-primary-500: #3b82f6;
  --color-primary-600: #2563eb;
  --color-primary-700: #1d4ed8;
  --color-primary-800: #1e40af;
  --color-primary-900: #1e3a8a;

  /* Neutral Colors */
  --color-gray-50: #f9fafb;
  --color-gray-100: #f3f4f6;
  --color-gray-200: #e5e7eb;
  --color-gray-300: #d1d5db;
  --color-gray-400: #9ca3af;
  --color-gray-500: #6b7280;
  --color-gray-600: #4b5563;
  --color-gray-700: #374151;
  --color-gray-800: #1f2937;
  --color-gray-900: #111827;

  /* Semantic Colors */
  --color-success-500: #22c55e;
  --color-success-600: #16a34a;
  --color-danger-500: #ef4444;
  --color-danger-600: #dc2626;
  --color-warning-500: #f59e0b;

  /* Background & Surface */
  --color-bg-primary: #ffffff;
  --color-bg-secondary: #f9fafb;
  --color-bg-tertiary: #f3f4f6;

  /* Text Colors */
  --color-text-primary: #111827;
  --color-text-secondary: #6b7280;
  --color-text-tertiary: #9ca3af;
  --color-text-inverse: #ffffff;
  --color-text-completed: #9ca3af;

  /* Border Colors */
  --color-border-default: #e5e7eb;
  --color-border-focus: #3b82f6;

  /* Shadow */
  --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  --shadow-md: 0 4px 6px -1px rgb(0 0 0 / 0.1);
  --shadow-lg: 0 10px 15px -3px rgb(0 0 0 / 0.1);
}
```

### 1.2 타이포그래피 (Typography)

```css
:root {
  /* Font Family */
  --font-family-sans: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;

  /* Font Sizes */
  --font-size-xs: 0.75rem;    /* 12px */
  --font-size-sm: 0.875rem;   /* 14px */
  --font-size-base: 1rem;     /* 16px */
  --font-size-lg: 1.125rem;   /* 18px */
  --font-size-xl: 1.25rem;    /* 20px */
  --font-size-2xl: 1.5rem;    /* 24px */
  --font-size-3xl: 1.875rem;  /* 30px */

  /* Font Weights */
  --font-weight-normal: 400;
  --font-weight-medium: 500;
  --font-weight-semibold: 600;
  --font-weight-bold: 700;

  /* Line Heights */
  --line-height-tight: 1.25;
  --line-height-normal: 1.5;
  --line-height-relaxed: 1.75;
}
```

**타이포그래피 스케일**

| 용도 | Size | Weight | Line Height |
|------|------|--------|-------------|
| 앱 타이틀 | 2xl (24px) | bold | tight |
| 섹션 헤더 | lg (18px) | semibold | tight |
| 본문 텍스트 | base (16px) | normal | normal |
| 할 일 항목 | base (16px) | normal | normal |
| 보조 텍스트 | sm (14px) | normal | normal |
| 캡션/라벨 | xs (12px) | medium | normal |

### 1.3 간격 시스템 (Spacing)

```css
:root {
  --spacing-0: 0;
  --spacing-1: 0.25rem;   /* 4px */
  --spacing-2: 0.5rem;    /* 8px */
  --spacing-3: 0.75rem;   /* 12px */
  --spacing-4: 1rem;      /* 16px */
  --spacing-5: 1.25rem;   /* 20px */
  --spacing-6: 1.5rem;    /* 24px */
  --spacing-8: 2rem;      /* 32px */
  --spacing-10: 2.5rem;   /* 40px */
  --spacing-12: 3rem;     /* 48px */
  --spacing-16: 4rem;     /* 64px */
}
```

### 1.4 보더 레디우스 (Border Radius)

```css
:root {
  --radius-none: 0;
  --radius-sm: 0.25rem;   /* 4px */
  --radius-md: 0.375rem;  /* 6px */
  --radius-lg: 0.5rem;    /* 8px */
  --radius-xl: 0.75rem;   /* 12px */
  --radius-2xl: 1rem;     /* 16px */
  --radius-full: 9999px;
}
```

### 1.5 트랜지션 (Transition)

```css
:root {
  --transition-fast: 150ms ease;
  --transition-normal: 200ms ease;
  --transition-slow: 300ms ease;
}
```

---

## 2. 컴포넌트 명세 (Component Specs)

### 2.1 TodoInput 컴포넌트

입력 폼과 추가 버튼을 포함하는 컴포넌트

**Props**

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `onAdd` | `(text: string) => void` | ✓ | - | 할 일 추가 콜백 |
| `maxLength` | `number` | - | 200 | 최대 입력 문자 수 |
| `placeholder` | `string` | - | "할 일을 입력하세요" | 플레이스홀더 텍스트 |

**상태 (States)**

| State | 스타일 |
|-------|--------|
| **Default** | border: `--color-border-default`, bg: `--color-bg-primary` |
| **Focus** | border: `--color-border-focus`, shadow: `--shadow-md` |
| **Error** | border: `--color-danger-500` (글자수 초과 시) |
| **Disabled** | bg: `--color-gray-100`, cursor: not-allowed |

**접근성 요구사항**
- `<input>` 에 `aria-label="새 할 일 입력"` 적용
- Enter 키로 제출 가능
- 글자수 초과 시 `aria-invalid="true"` 설정
- 버튼에 `aria-label="할 일 추가"` 적용

**레이아웃**
```
┌─────────────────────────────────────────────────────────┐
│ ┌─────────────────────────────────────────┐ ┌────────┐ │
│ │  할 일을 입력하세요...                  │ │  추가  │ │
│ └─────────────────────────────────────────┘ └────────┘ │
│                                              150/200   │
└─────────────────────────────────────────────────────────┘
```

---

### 2.2 TodoItem 컴포넌트

개별 할 일 항목을 표시하는 컴포넌트

**Props**

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `id` | `string` | ✓ | - | 고유 식별자 |
| `text` | `string` | ✓ | - | 할 일 텍스트 |
| `completed` | `boolean` | ✓ | - | 완료 상태 |
| `onToggle` | `(id: string) => void` | ✓ | - | 완료 토글 콜백 |
| `onDelete` | `(id: string) => void` | ✓ | - | 삭제 콜백 |

**상태 (States)**

| State | 체크박스 | 텍스트 | 배경 |
|-------|----------|--------|------|
| **미완료** | 빈 원형 | 기본 색상 | `--color-bg-primary` |
| **완료** | 체크된 원형 (primary-500) | 취소선, `--color-text-completed` | `--color-bg-primary` |
| **Hover** | - | - | `--color-bg-secondary` |
| **Focus** | outline: `--color-border-focus` | - | - |

**접근성 요구사항**
- 체크박스에 `role="checkbox"`, `aria-checked` 적용
- 삭제 버튼에 `aria-label="[할 일 텍스트] 삭제"` 적용
- 키보드로 체크박스 토글 가능 (Space)
- 삭제 버튼 hover 시에만 표시 (키보드 focus 시에도 표시)

**레이아웃**
```
┌─────────────────────────────────────────────────────────┐
│  ○  우유 사기                                      [🗑] │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│  ✓  빨래 돌리기 (취소선)                           [🗑] │
└─────────────────────────────────────────────────────────┘
```

---

### 2.3 TodoList 컴포넌트

할 일 목록을 표시하는 컨테이너 컴포넌트

**Props**

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `todos` | `Todo[]` | ✓ | - | 할 일 배열 |
| `onToggle` | `(id: string) => void` | ✓ | - | 완료 토글 콜백 |
| `onDelete` | `(id: string) => void` | ✓ | - | 삭제 콜백 |

**상태 (States)**

| State | 표시 |
|-------|------|
| **빈 목록** | 빈 상태 일러스트 + "할 일이 없습니다" 메시지 |
| **필터 결과 없음** | "해당하는 할 일이 없습니다" 메시지 |
| **목록 있음** | TodoItem 리스트 표시 |

**접근성 요구사항**
- `<ul role="list">` 사용
- 각 아이템은 `<li>` 로 감싸기
- 빈 상태 메시지에 `role="status"` 적용

**레이아웃**
```
┌─────────────────────────────────────────────────────────┐
│  ┌───────────────────────────────────────────────────┐  │
│  │  ○  우유 사기                                [🗑] │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │  ✓  빨래 돌리기                              [🗑] │  │
│  └───────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────┐  │
│  │  ○  운동하기                                 [🗑] │  │
│  └───────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────┘
```

---

### 2.4 TodoFilter 컴포넌트

필터 버튼 그룹 컴포넌트

**Props**

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `currentFilter` | `FilterType` | ✓ | - | 현재 선택된 필터 |
| `onFilterChange` | `(filter: FilterType) => void` | ✓ | - | 필터 변경 콜백 |
| `counts` | `{ all: number; active: number; completed: number }` | - | - | 각 필터별 개수 |

**상태 (States)**

| State | 스타일 |
|-------|--------|
| **Default** | bg: transparent, color: `--color-text-secondary` |
| **Hover** | bg: `--color-gray-100` |
| **Active/Selected** | bg: `--color-primary-100`, color: `--color-primary-700`, font-weight: medium |
| **Focus** | outline: `--color-border-focus` |

**접근성 요구사항**
- `role="tablist"` 컨테이너에 적용
- 각 버튼에 `role="tab"`, `aria-selected` 적용
- 키보드 좌우 화살표로 탐색 가능

**레이아웃**
```
┌─────────────────────────────────────────────────────────┐
│   [ 전체 (5) ]   [ 진행중 (3) ]   [ 완료 (2) ]         │
└─────────────────────────────────────────────────────────┘
```

---

### 2.5 Button 컴포넌트 (공통)

**Props**

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `variant` | `'primary' \| 'secondary' \| 'ghost' \| 'danger'` | - | 'primary' | 버튼 스타일 |
| `size` | `'sm' \| 'md' \| 'lg'` | - | 'md' | 버튼 크기 |
| `disabled` | `boolean` | - | false | 비활성화 상태 |
| `children` | `ReactNode` | ✓ | - | 버튼 내용 |
| `onClick` | `() => void` | - | - | 클릭 콜백 |

**스타일 Variants**

| Variant | Default | Hover | Active |
|---------|---------|-------|--------|
| **primary** | bg: `--primary-600`, text: white | bg: `--primary-700` | bg: `--primary-800` |
| **secondary** | bg: `--gray-100`, text: `--gray-700` | bg: `--gray-200` | bg: `--gray-300` |
| **ghost** | bg: transparent, text: `--gray-600` | bg: `--gray-100` | bg: `--gray-200` |
| **danger** | bg: `--danger-500`, text: white | bg: `--danger-600` | bg: `--danger-700` |

**크기 (Size)**

| Size | Padding | Font Size | Height |
|------|---------|-----------|--------|
| sm | 8px 12px | 14px | 32px |
| md | 10px 16px | 16px | 40px |
| lg | 12px 20px | 18px | 48px |

---

## 3. 레이아웃 (Layout)

### 3.1 전체 앱 레이아웃

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│                        Todo List                            │
│                    할 일을 관리하세요                        │
│                                                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │ ┌─────────────────────────────────┐ ┌──────────────┐ │  │
│  │ │  할 일을 입력하세요...          │ │    추가     │ │  │
│  │ └─────────────────────────────────┘ └──────────────┘ │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │   [ 전체 (5) ]   [ 진행중 (3) ]   [ 완료 (2) ]       │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                                                       │  │
│  │    ○  우유 사기                                  [🗑] │  │
│  │    ───────────────────────────────────────────────    │  │
│  │    ✓  빨래 돌리기                                [🗑] │  │
│  │    ───────────────────────────────────────────────    │  │
│  │    ○  운동하기                                   [🗑] │  │
│  │                                                       │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │              남은 할 일: 3개 | 완료: 2개              │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### 3.2 빈 상태 (Empty State)

```
┌───────────────────────────────────────────────────────┐
│                                                       │
│                      📝                               │
│                                                       │
│                할 일이 없습니다                        │
│           새로운 할 일을 추가해보세요                  │
│                                                       │
└───────────────────────────────────────────────────────┘
```

### 3.3 컨테이너 크기

```css
.app-container {
  max-width: 540px;
  margin: 0 auto;
  padding: var(--spacing-4);
}

.card {
  background: var(--color-bg-primary);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-lg);
  padding: var(--spacing-6);
}
```

---

## 4. 반응형 가이드 (Responsive Guide)

### 4.1 브레이크포인트

```css
:root {
  --breakpoint-sm: 640px;   /* 모바일 */
  --breakpoint-md: 768px;   /* 태블릿 */
  --breakpoint-lg: 1024px;  /* 데스크톱 */
}
```

### 4.2 반응형 동작

| 요소 | Mobile (< 640px) | Tablet (640-1024px) | Desktop (> 1024px) |
|------|------------------|---------------------|---------------------|
| **컨테이너** | 100% - 32px padding | 540px 고정 | 540px 고정 |
| **입력 폼** | 세로 배치 (입력 위, 버튼 아래) | 가로 배치 | 가로 배치 |
| **필터** | 가로 스크롤 가능 | 전체 표시 | 전체 표시 |
| **폰트 크기** | 기본 | 기본 | 기본 |
| **간격** | spacing-3 ~ 4 | spacing-4 ~ 6 | spacing-4 ~ 6 |
| **삭제 버튼** | 항상 표시 | hover 시 표시 | hover 시 표시 |

### 4.3 모바일 특화 스타일

```css
/* Mobile (< 640px) */
@media (max-width: 639px) {
  .todo-input-container {
    flex-direction: column;
    gap: var(--spacing-3);
  }
  
  .todo-input-container button {
    width: 100%;
  }
  
  .todo-item .delete-button {
    opacity: 1; /* 항상 표시 */
  }
  
  .filter-group {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
  }
}
```

### 4.4 터치 타겟

모바일에서 터치 영역은 최소 44x44px 보장:

```css
.touch-target {
  min-width: 44px;
  min-height: 44px;
}

.checkbox-container {
  padding: var(--spacing-2); /* 터치 영역 확장 */
}
```

---

## 5. 인터랙션 가이드 (Interaction Guide)

### 5.1 마이크로 인터랙션

| 액션 | 애니메이션 |
|------|-----------|
| **항목 추가** | 위에서 슬라이드 + 페이드 인 (200ms) |
| **항목 삭제** | 오른쪽 슬라이드 + 페이드 아웃 (200ms) |
| **완료 토글** | 체크 아이콘 스케일 (150ms) |
| **버튼 호버** | 배경색 전환 (150ms) |
| **포커스** | 아웃라인 페이드 인 (100ms) |

### 5.2 키보드 단축키

| 키 | 컨텍스트 | 동작 |
|----|----------|------|
| `Enter` | 입력창 | 할 일 추가 |
| `Space` | 체크박스 포커스 | 완료 토글 |
| `Delete` / `Backspace` | 항목 포커스 | 항목 삭제 |
| `Tab` | 전역 | 다음 요소로 이동 |
| `←` / `→` | 필터 그룹 | 필터 이동 |

---

## 6. 접근성 체크리스트 (Accessibility Checklist)

- [ ] 색상 대비 비율 4.5:1 이상 (WCAG AA)
- [ ] 모든 인터랙티브 요소 키보드 접근 가능
- [ ] 포커스 상태 시각적으로 명확
- [ ] 스크린 리더용 적절한 ARIA 레이블
- [ ] 터치 타겟 최소 44x44px
- [ ] 애니메이션 감소 설정 존중 (`prefers-reduced-motion`)
- [ ] 시맨틱 HTML 사용
- [ ] 폼 요소에 적절한 레이블 연결

```css
/* 애니메이션 감소 설정 존중 */
@media (prefers-reduced-motion: reduce) {
  * {
    animation: none !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

이 디자인 시스템과 컴포넌트 명세를 기반으로 Frontend 에이전트가 일관되고 접근성 높은 UI를 구현할 수 있습니다.
