파일 쓰기 권한이 없어서 코드를 직접 출력하겠습니다.

---

## Todo App 완전 구현 (TypeScript + Tailwind CSS)

### 1. types/todo.ts

```typescript
/**
 * Todo 항목의 타입 정의
 */
export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
}

/**
 * 필터 타입 정의
 */
export type FilterType = 'all' | 'active' | 'completed';

/**
 * useTodos 훅의 반환 타입
 */
export interface UseTodosReturn {
  todos: Todo[];
  filteredTodos: Todo[];
  filter: FilterType;
  addTodo: (text: string) => void;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  editTodo: (id: string, text: string) => void;
  setFilter: (filter: FilterType) => void;
  clearCompleted: () => void;
  activeCount: number;
  completedCount: number;
}
```

---

### 2. hooks/useTodos.ts

```typescript
import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Todo, FilterType, UseTodosReturn } from '../types/todo';

const STORAGE_KEY = 'react-todos';

function loadTodos(): Todo[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveTodos(todos: Todo[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch {
    console.error('Failed to save todos');
  }
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function useTodos(): UseTodosReturn {
  const [todos, setTodos] = useState<Todo[]>(() => loadTodos());
  const [filter, setFilter] = useState<FilterType>('all');

  useEffect(() => {
    saveTodos(todos);
  }, [todos]);

  const addTodo = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    
    setTodos((prev) => [{
      id: generateId(),
      text: trimmed,
      completed: false,
      createdAt: Date.now(),
    }, ...prev]);
  }, []);

  const toggleTodo = useCallback((id: string) => {
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      )
    );
  }, []);

  const deleteTodo = useCallback((id: string) => {
    setTodos((prev) => prev.filter((todo) => todo.id !== id));
  }, []);

  const editTodo = useCallback((id: string, text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    
    setTodos((prev) =>
      prev.map((todo) =>
        todo.id === id ? { ...todo, text: trimmed } : todo
      )
    );
  }, []);

  const clearCompleted = useCallback(() => {
    setTodos((prev) => prev.filter((todo) => !todo.completed));
  }, []);

  const filteredTodos = useMemo(() => {
    switch (filter) {
      case 'active':
        return todos.filter((todo) => !todo.completed);
      case 'completed':
        return todos.filter((todo) => todo.completed);
      default:
        return todos;
    }
  }, [todos, filter]);

  const activeCount = useMemo(
    () => todos.filter((todo) => !todo.completed).length,
    [todos]
  );

  const completedCount = useMemo(
    () => todos.filter((todo) => todo.completed).length,
    [todos]
  );

  return {
    todos,
    filteredTodos,
    filter,
    addTodo,
    toggleTodo,
    deleteTodo,
    editTodo,
    setFilter,
    clearCompleted,
    activeCount,
    completedCount,
  };
}
```

---

### 3. components/TodoInput.tsx

```tsx
import { useState, useCallback, type FormEvent, type KeyboardEvent } from 'react';

interface TodoInputProps {
  onAdd: (text: string) => void;
}

export function TodoInput({ onAdd }: TodoInputProps) {
  const [value, setValue] = useState('');

  const handleSubmit = useCallback((e: FormEvent) => {
    e.preventDefault();
    if (value.trim()) {
      onAdd(value);
      setValue('');
    }
  }, [value, onAdd]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (value.trim()) {
        onAdd(value);
        setValue('');
      }
    }
  }, [value, onAdd]);

  return (
    <form onSubmit={handleSubmit} className="mb-6">
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="할 일을 입력하세요..."
          className="flex-1 px-4 py-3 text-gray-700 bg-white border border-gray-300
                     rounded-lg shadow-sm placeholder-gray-400
                     focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent
                     transition-all duration-200"
          aria-label="새 할 일 입력"
          autoFocus
        />
        <button
          type="submit"
          disabled={!value.trim()}
          className="px-6 py-3 font-medium text-white bg-blue-500 rounded-lg shadow-sm
                     hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500
                     focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed
                     transition-all duration-200"
        >
          추가
        </button>
      </div>
    </form>
  );
}
```

---

### 4. components/TodoItem.tsx

```tsx
import { useState, useCallback, useRef, useEffect, type KeyboardEvent } from 'react';
import type { Todo } from '../types/todo';

interface TodoItemProps {
  todo: Todo;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, text: string) => void;
}

export function TodoItem({ todo, onToggle, onDelete, onEdit }: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(todo.text);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleDoubleClick = useCallback(() => {
    setIsEditing(true);
    setEditValue(todo.text);
  }, [todo.text]);

  const handleSave = useCallback(() => {
    const trimmed = editValue.trim();
    if (trimmed && trimmed !== todo.text) {
      onEdit(todo.id, trimmed);
    } else {
      setEditValue(todo.text);
    }
    setIsEditing(false);
  }, [editValue, todo.id, todo.text, onEdit]);

  const handleCancel = useCallback(() => {
    setEditValue(todo.text);
    setIsEditing(false);
  }, [todo.text]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      handleSave();
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  }, [handleSave, handleCancel]);

  if (isEditing) {
    return (
      <li className="flex items-center gap-3 p-4 bg-white border border-blue-300 rounded-lg shadow-sm">
        <input
          ref={inputRef}
          type="text"
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleSave}
          className="flex-1 px-3 py-2 border border-gray-300 rounded-md
                     focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </li>
    );
  }

  return (
    <li className={`flex items-center gap-3 p-4 bg-white border border-gray-200 rounded-lg
                    shadow-sm hover:shadow-md transition-all duration-200 group
                    ${todo.completed ? 'bg-gray-50' : ''}`}>
      <button
        onClick={() => onToggle(todo.id)}
        className={`flex-shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center
                    transition-all duration-200
                    ${todo.completed
                      ? 'bg-green-500 border-green-500'
                      : 'border-gray-300 hover:border-green-400'}`}
        aria-label={todo.completed ? '완료 취소' : '완료 처리'}
      >
        {todo.completed && (
          <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        )}
      </button>

      <span
        onDoubleClick={handleDoubleClick}
        className={`flex-1 cursor-pointer select-none transition-all duration-200
                    ${todo.completed ? 'text-gray-400 line-through' : 'text-gray-700'}`}
        title="더블클릭하여 수정"
      >
        {todo.text}
      </span>

      <button
        onClick={() => onDelete(todo.id)}
        className="flex-shrink-0 p-2 text-gray-400 opacity-0 group-hover:opacity-100
                   hover:text-red-500 rounded-md hover:bg-red-50 transition-all duration-200"
        aria-label="삭제"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    </li>
  );
}
```

---

### 5. components/TodoList.tsx

```tsx
import type { Todo } from '../types/todo';
import { TodoItem } from './TodoItem';

interface TodoListProps {
  todos: Todo[];
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onEdit: (id: string, text: string) => void;
}

export function TodoList({ todos, onToggle, onDelete, onEdit }: TodoListProps) {
  if (todos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400">
        <svg className="w-16 h-16 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
        </svg>
        <p className="text-lg font-medium">할 일이 없습니다</p>
        <p className="text-sm">새로운 할 일을 추가해보세요!</p>
      </div>
    );
  }

  return (
    <ul className="space-y-2" role="list" aria-label="할 일 목록">
      {todos.map((todo) => (
        <TodoItem
          key={todo.id}
          todo={todo}
          onToggle={onToggle}
          onDelete={onDelete}
          onEdit={onEdit}
        />
      ))}
    </ul>
  );
}
```

---

### 6. components/TodoFilter.tsx

```tsx
import type { FilterType } from '../types/todo';

interface TodoFilterProps {
  filter: FilterType;
  onFilterChange: (filter: FilterType) => void;
  activeCount: number;
  completedCount: number;
  onClearCompleted: () => void;
}

const FILTER_OPTIONS: { value: FilterType; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'active', label: '진행중' },
  { value: 'completed', label: '완료' },
];

export function TodoFilter({
  filter,
  onFilterChange,
  activeCount,
  completedCount,
  onClearCompleted,
}: TodoFilterProps) {
  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4
                    bg-gray-50 border border-gray-200 rounded-lg">
      <span className="text-sm text-gray-600">
        <span className="font-semibold text-blue-600">{activeCount}</span>개 남음
      </span>

      <div className="flex gap-1 p-1 bg-gray-200 rounded-lg" role="tablist">
        {FILTER_OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            onClick={() => onFilterChange(value)}
            role="tab"
            aria-selected={filter === value}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-all duration-200
                        ${filter === value
                          ? 'bg-white text-blue-600 shadow-sm'
                          : 'text-gray-600 hover:text-gray-800 hover:bg-gray-100'}`}
          >
            {label}
          </button>
        ))}
      </div>

      <button
        onClick={onClearCompleted}
        disabled={completedCount === 0}
        className="text-sm text-gray-500 hover:text-red-500
                   disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
      >
        완료 삭제 ({completedCount})
      </button>
    </div>
  );
}
```

---

### 7. App.tsx

```tsx
import { useTodos } from './hooks/useTodos';
import { TodoInput } from './components/TodoInput';
import { TodoList } from './components/TodoList';
import { TodoFilter } from './components/TodoFilter';

export function App() {
  const {
    filteredTodos,
    filter,
    addTodo,
    toggleTodo,
    deleteTodo,
    editTodo,
    setFilter,
    clearCompleted,
    activeCount,
    completedCount,
  } = useTodos();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Todo App</h1>
          <p className="text-gray-600">할 일을 관리하고 생산성을 높이세요</p>
        </header>

        <main className="bg-white rounded-2xl shadow-xl p-6 space-y-6">
          <TodoInput onAdd={addTodo} />

          <TodoFilter
            filter={filter}
            onFilterChange={setFilter}
            activeCount={activeCount}
            completedCount={completedCount}
            onClearCompleted={clearCompleted}
          />

          <TodoList
            todos={filteredTodos}
            onToggle={toggleTodo}
            onDelete={deleteTodo}
            onEdit={editTodo}
          />
        </main>

        <footer className="text-center mt-8 text-gray-500 text-sm">
          <p>더블클릭으로 수정 | Enter로 저장 | Esc로 취소</p>
        </footer>
      </div>
    </div>
  );
}

export default App;
```

---

## 주요 기능 요약

| 기능 | 설명 |
|------|------|
| **CRUD** | 생성, 읽기, 수정, 삭제 |
| **토글** | 체크박스 클릭으로 완료/미완료 전환 |
| **필터링** | 전체/진행중/완료 필터 |
| **LocalStorage** | 브라우저 새로고침 후에도 데이터 유지 |
| **인라인 편집** | 더블클릭으로 수정, Enter 저장, Esc 취소 |
| **일괄 삭제** | 완료 항목 한 번에 삭제 |
| **접근성** | ARIA 속성, 키보드 네비게이션 |
| **반응형** | 모바일/데스크톱 대응 |
