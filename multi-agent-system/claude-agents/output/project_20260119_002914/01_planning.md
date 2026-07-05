# Todo 앱 기획 및 설계

## 1. 기능 명세서 (Feature Specification)

### 핵심 기능

| 기능 | 설명 | 수락 기준 |
|------|------|-----------|
| **할 일 추가** | 새로운 Todo 항목 생성 | - 텍스트 입력 후 Enter 또는 버튼 클릭으로 추가<br>- 빈 문자열 입력 시 추가 불가<br>- 추가 후 입력창 초기화 |
| **할 일 조회** | Todo 목록 표시 | - 모든 Todo 항목 리스트로 표시<br>- 완료/미완료 상태 시각적 구분 |
| **할 일 완료 토글** | 완료 상태 변경 | - 클릭으로 완료/미완료 전환<br>- 완료 시 취소선 표시 |
| **할 일 삭제** | Todo 항목 제거 | - 삭제 버튼 클릭으로 즉시 삭제<br>- 삭제 후 목록 자동 갱신 |
| **필터링** | 상태별 필터 | - 전체/완료/미완료 3가지 필터<br>- 필터 변경 시 즉시 반영 |

### 엣지 케이스 및 에러 처리

- **빈 입력**: 공백만 있는 입력은 trim 후 빈 문자열이면 무시
- **긴 텍스트**: 최대 200자 제한, 초과 시 경고
- **빈 목록**: "할 일이 없습니다" 메시지 표시
- **로컬 스토리지 오류**: 저장 실패 시 사용자 알림

---

## 2. 시스템 아키텍처 (System Architecture)

```
┌─────────────────────────────────────────────────────┐
│                    React App                        │
├─────────────────────────────────────────────────────┤
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │
│  │  TodoInput  │  │  TodoList   │  │ TodoFilter  │ │
│  │  Component  │  │  Component  │  │  Component  │ │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘ │
│         │                │                │        │
│         └────────────────┼────────────────┘        │
│                          ▼                         │
│                 ┌─────────────────┐                │
│                 │   App (State)   │                │
│                 │   - todos[]     │                │
│                 │   - filter      │                │
│                 └────────┬────────┘                │
│                          │                         │
├──────────────────────────┼─────────────────────────┤
│                          ▼                         │
│                 ┌─────────────────┐                │
│                 │ LocalStorage    │                │
│                 │ Service         │                │
│                 └─────────────────┘                │
└─────────────────────────────────────────────────────┘
```

### 컴포넌트 구조

```
src/
├── components/
│   ├── TodoInput.tsx      # 할 일 입력 폼
│   ├── TodoList.tsx       # 할 일 목록
│   ├── TodoItem.tsx       # 개별 할 일 항목
│   └── TodoFilter.tsx     # 필터 버튼 그룹
├── hooks/
│   └── useTodos.ts        # Todo 상태 관리 커스텀 훅
├── services/
│   └── storage.ts         # LocalStorage 유틸리티
├── types/
│   └── todo.ts            # TypeScript 타입 정의
├── App.tsx
└── index.tsx
```

---

## 3. 데이터 모델 (Data Model)

```typescript
// types/todo.ts

export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

export type FilterType = 'all' | 'active' | 'completed';

export interface TodoState {
  todos: Todo[];
  filter: FilterType;
}

// Action types for state management
export type TodoAction =
  | { type: 'ADD_TODO'; payload: string }
  | { type: 'TOGGLE_TODO'; payload: string }
  | { type: 'DELETE_TODO'; payload: string }
  | { type: 'SET_FILTER'; payload: FilterType }
  | { type: 'LOAD_TODOS'; payload: Todo[] };
```

---

## 4. 기술 스택 (Tech Stack)

| 분류 | 기술 | 선택 이유 |
|------|------|-----------|
| **Framework** | React 18 | 컴포넌트 기반 UI, 풍부한 생태계 |
| **Language** | TypeScript | 타입 안정성, 개발 생산성 |
| **Build Tool** | Vite | 빠른 개발 서버, 간단한 설정 |
| **Styling** | CSS Modules | 스코프된 스타일, 별도 라이브러리 불필요 |
| **Storage** | LocalStorage | 서버 없이 데이터 영속성 |
| **Testing** | Vitest + Testing Library | Vite와 통합, React 친화적 |
| **ID 생성** | crypto.randomUUID() | 브라우저 내장, 외부 의존성 없음 |

---

## 5. 작업 분해 (Task Breakdown)

### Designer 태스크

| ID | 태스크 | 산출물 |
|----|--------|--------|
| D1 | UI/UX 와이어프레임 설계 | 와이어프레임 문서 |
| D2 | 컬러 팔레트 및 타이포그래피 정의 | 디자인 토큰 |
| D3 | 컴포넌트 상태별 디자인 (hover, active, disabled) | 상태 명세 |
| D4 | 반응형 브레이크포인트 정의 | 반응형 가이드 |

### Backend 태스크

| ID | 태스크 | 산출물 |
|----|--------|--------|
| B1 | LocalStorage 서비스 구현 | `services/storage.ts` |
| B2 | Todo 상태 관리 훅 구현 | `hooks/useTodos.ts` |
| B3 | 타입 정의 | `types/todo.ts` |

### Frontend 태스크

| ID | 태스크 | 의존성 |
|----|--------|--------|
| F1 | 프로젝트 초기 설정 (Vite + React + TS) | - |
| F2 | TodoInput 컴포넌트 구현 | D1, B3 |
| F3 | TodoItem 컴포넌트 구현 | D1, D3, B3 |
| F4 | TodoList 컴포넌트 구현 | F3 |
| F5 | TodoFilter 컴포넌트 구현 | D1, B3 |
| F6 | App 컴포넌트 통합 | F2, F4, F5, B2 |
| F7 | 스타일링 적용 | D2, D4 |

### QA 태스크

| ID | 태스크 | 테스트 범위 |
|----|--------|-------------|
| Q1 | 단위 테스트 작성 | 각 컴포넌트, 훅, 서비스 |
| Q2 | 통합 테스트 작성 | 전체 워크플로우 |
| Q3 | 엣지 케이스 테스트 | 빈 입력, 긴 텍스트, 빈 목록 |
| Q4 | 브라우저 호환성 테스트 | Chrome, Firefox, Safari |

---

## 작업 의존성 다이어그램

```
D1 ──┬──> F2
     ├──> F3 ──> F4
     └──> F5
                    ╲
D2 ──────────────────> F7
D3 ──> F3              │
D4 ──────────────────> F7
                       │
B3 ──┬──> F2           │
     ├──> F3           │
     └──> F5           │
                       │
B1 ──> B2 ────────────>│──> F6 ──> Q1 ──> Q2 ──> Q3 ──> Q4
```

---

## 다음 단계

이 명세서를 기반으로 각 에이전트가 순차적으로 작업을 진행합니다:

1. **Designer**: 와이어프레임과 디자인 시스템 정의
2. **Backend**: 데이터 레이어와 상태 관리 구현
3. **Frontend**: UI 컴포넌트 개발 및 통합
4. **QA**: 테스트 작성 및 품질 검증
