# Todo 앱 백엔드 구현

Planner의 분석을 보면 LocalStorage 기반의 클라이언트 사이드 앱으로 설계되어 있습니다. 하지만 Backend 태스크로 할당된 작업과 향후 확장성을 고려하여, 두 가지 버전을 제공하겠습니다:

1. **LocalStorage 서비스** (현재 명세 기준)
2. **REST API 설계** (서버 확장 시 참조용)

---

## 1. 타입 정의

```typescript
// types/todo.ts

export interface Todo {
  id: string;
  text: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
}

export type FilterType = 'all' | 'active' | 'completed';

export interface CreateTodoDTO {
  text: string;
}

export interface UpdateTodoDTO {
  text?: string;
  completed?: boolean;
}

// API 응답 타입
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, string>;
}

// 페이지네이션 (확장용)
export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
```

---

## 2. LocalStorage 서비스 구현

```typescript
// services/storage.ts

import type { Todo } from '../types/todo';

const STORAGE_KEY = 'todos';

export class StorageService {
  private static instance: StorageService;

  private constructor() {}

  static getInstance(): StorageService {
    if (!StorageService.instance) {
      StorageService.instance = new StorageService();
    }
    return StorageService.instance;
  }

  getTodos(): Todo[] {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      if (!data) return [];
      
      const todos = JSON.parse(data) as Todo[];
      return todos.sort((a, b) => b.createdAt - a.createdAt);
    } catch (error) {
      console.error('Failed to load todos from storage:', error);
      return [];
    }
  }

  saveTodos(todos: Todo[]): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
      return true;
    } catch (error) {
      console.error('Failed to save todos to storage:', error);
      return false;
    }
  }

  addTodo(text: string): Todo | null {
    const trimmedText = text.trim();
    
    if (!trimmedText) {
      return null;
    }
    
    if (trimmedText.length > 200) {
      throw new Error('Todo text exceeds maximum length of 200 characters');
    }

    const newTodo: Todo = {
      id: crypto.randomUUID(),
      text: trimmedText,
      completed: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    const todos = this.getTodos();
    todos.unshift(newTodo);
    
    if (!this.saveTodos(todos)) {
      throw new Error('Failed to save todo');
    }
    
    return newTodo;
  }

  updateTodo(id: string, updates: Partial<Pick<Todo, 'text' | 'completed'>>): Todo | null {
    const todos = this.getTodos();
    const index = todos.findIndex(todo => todo.id === id);
    
    if (index === -1) {
      return null;
    }

    if (updates.text !== undefined) {
      const trimmedText = updates.text.trim();
      if (!trimmedText) {
        throw new Error('Todo text cannot be empty');
      }
      if (trimmedText.length > 200) {
        throw new Error('Todo text exceeds maximum length of 200 characters');
      }
      updates.text = trimmedText;
    }

    todos[index] = {
      ...todos[index],
      ...updates,
      updatedAt: Date.now(),
    };

    if (!this.saveTodos(todos)) {
      throw new Error('Failed to update todo');
    }

    return todos[index];
  }

  toggleTodo(id: string): Todo | null {
    const todos = this.getTodos();
    const todo = todos.find(t => t.id === id);
    
    if (!todo) {
      return null;
    }

    return this.updateTodo(id, { completed: !todo.completed });
  }

  deleteTodo(id: string): boolean {
    const todos = this.getTodos();
    const filteredTodos = todos.filter(todo => todo.id !== id);
    
    if (filteredTodos.length === todos.length) {
      return false;
    }

    return this.saveTodos(filteredTodos);
  }

  clearCompleted(): number {
    const todos = this.getTodos();
    const activeTodos = todos.filter(todo => !todo.completed);
    const deletedCount = todos.length - activeTodos.length;
    
    this.saveTodos(activeTodos);
    return deletedCount;
  }
}

export const storageService = StorageService.getInstance();
```

---

## 3. Todo 상태 관리 훅

```typescript
// hooks/useTodos.ts

import { useState, useEffect, useCallback, useMemo } from 'react';
import type { Todo, FilterType } from '../types/todo';
import { storageService } from '../services/storage';

interface UseTodosReturn {
  todos: Todo[];
  filteredTodos: Todo[];
  filter: FilterType;
  isLoading: boolean;
  error: string | null;
  counts: {
    total: number;
    active: number;
    completed: number;
  };
  addTodo: (text: string) => boolean;
  toggleTodo: (id: string) => void;
  deleteTodo: (id: string) => void;
  updateTodo: (id: string, text: string) => boolean;
  setFilter: (filter: FilterType) => void;
  clearCompleted: () => void;
  clearError: () => void;
}

export function useTodos(): UseTodosReturn {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [filter, setFilter] = useState<FilterType>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 초기 로드
  useEffect(() => {
    try {
      const loadedTodos = storageService.getTodos();
      setTodos(loadedTodos);
    } catch (err) {
      setError('할 일 목록을 불러오는데 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const filteredTodos = useMemo(() => {
    switch (filter) {
      case 'active':
        return todos.filter(todo => !todo.completed);
      case 'completed':
        return todos.filter(todo => todo.completed);
      default:
        return todos;
    }
  }, [todos, filter]);

  const counts = useMemo(() => ({
    total: todos.length,
    active: todos.filter(todo => !todo.completed).length,
    completed: todos.filter(todo => todo.completed).length,
  }), [todos]);

  const addTodo = useCallback((text: string): boolean => {
    try {
      const newTodo = storageService.addTodo(text);
      if (!newTodo) {
        return false;
      }
      setTodos(prev => [newTodo, ...prev]);
      setError(null);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : '할 일 추가에 실패했습니다.');
      return false;
    }
  }, []);

  const toggleTodo = useCallback((id: string): void => {
    try {
      const updatedTodo = storageService.toggleTodo(id);
      if (updatedTodo) {
        setTodos(prev =>
          prev.map(todo => (todo.id === id ? updatedTodo : todo))
        );
        setError(null);
      }
    } catch (err) {
      setError('상태 변경에 실패했습니다.');
    }
  }, []);

  const deleteTodo = useCallback((id: string): void => {
    try {
      if (storageService.deleteTodo(id)) {
        setTodos(prev => prev.filter(todo => todo.id !== id));
        setError(null);
      }
    } catch (err) {
      setError('삭제에 실패했습니다.');
    }
  }, []);

  const updateTodo = useCallback((id: string, text: string): boolean => {
    try {
      const updatedTodo = storageService.updateTodo(id, { text });
      if (updatedTodo) {
        setTodos(prev =>
          prev.map(todo => (todo.id === id ? updatedTodo : todo))
        );
        setError(null);
        return true;
      }
      return false;
    } catch (err) {
      setError(err instanceof Error ? err.message : '수정에 실패했습니다.');
      return false;
    }
  }, []);

  const clearCompleted = useCallback((): void => {
    try {
      storageService.clearCompleted();
      setTodos(prev => prev.filter(todo => !todo.completed));
      setError(null);
    } catch (err) {
      setError('완료된 항목 삭제에 실패했습니다.');
    }
  }, []);

  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  return {
    todos,
    filteredTodos,
    filter,
    isLoading,
    error,
    counts,
    addTodo,
    toggleTodo,
    deleteTodo,
    updateTodo,
    setFilter,
    clearCompleted,
    clearError,
  };
}
```

---

## 4. REST API 설계 (서버 확장 시 참조)

향후 서버 기반으로 전환할 경우를 위한 API 명세입니다.

### API 엔드포인트 정의

```typescript
// api/routes/todos.ts

import { Router, Request, Response, NextFunction } from 'express';
import { TodoService } from '../services/TodoService';
import { validateTodo, validateUpdateTodo } from '../middleware/validation';
import { ApiError } from '../types/errors';

const router = Router();
const todoService = new TodoService();

/**
 * GET /api/todos
 * 할 일 목록 조회
 * 
 * Query Parameters:
 *   - filter: 'all' | 'active' | 'completed' (default: 'all')
 *   - page: number (default: 1)
 *   - limit: number (default: 50, max: 100)
 * 
 * Response: 200 OK
 *   { success: true, data: { items: Todo[], total, page, limit, hasMore } }
 */
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const filter = (req.query.filter as string) || 'all';
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));

    const result = await todoService.getTodos({ filter, page, limit });
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/todos/:id
 * 단일 할 일 조회
 * 
 * Response: 200 OK | 404 Not Found
 */
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const todo = await todoService.getTodoById(req.params.id);
    
    if (!todo) {
      throw new ApiError('TODO_NOT_FOUND', '할 일을 찾을 수 없습니다.', 404);
    }

    res.json({
      success: true,
      data: todo,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/todos
 * 새 할 일 생성
 * 
 * Request Body: { text: string }
 * Response: 201 Created
 */
router.post('/', validateTodo, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { text } = req.body;
    const todo = await todoService.createTodo(text);

    res.status(201).json({
      success: true,
      data: todo,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/todos/:id
 * 할 일 수정
 * 
 * Request Body: { text?: string, completed?: boolean }
 * Response: 200 OK | 404 Not Found
 */
router.patch('/:id', validateUpdateTodo, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { text, completed } = req.body;
    const todo = await todoService.updateTodo(req.params.id, { text, completed });

    if (!todo) {
      throw new ApiError('TODO_NOT_FOUND', '할 일을 찾을 수 없습니다.', 404);
    }

    res.json({
      success: true,
      data: todo,
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/todos/:id
 * 할 일 삭제
 * 
 * Response: 204 No Content | 404 Not Found
 */
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const deleted = await todoService.deleteTodo(req.params.id);

    if (!deleted) {
      throw new ApiError('TODO_NOT_FOUND', '할 일을 찾을 수 없습니다.', 404);
    }

    res.status(204).send();
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/todos
 * 완료된 할 일 일괄 삭제
 * 
 * Query: ?completed=true
 * Response: 200 OK
 */
router.delete('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (req.query.completed !== 'true') {
      throw new ApiError('INVALID_OPERATION', '완료된 항목만 삭제할 수 있습니다.', 400);
    }

    const deletedCount = await todoService.clearCompleted();

    res.json({
      success: true,
      data: { deletedCount },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
```

### 서비스 클래스 (서버용)

```typescript
// api/services/TodoService.ts

import { PrismaClient } from '@prisma/client';
import type { Todo, FilterType, UpdateTodoDTO } from '../types/todo';
import { ApiError } from '../types/errors';

interface GetTodosOptions {
  filter: FilterType;
  page: number;
  limit: number;
}

export class TodoService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient();
  }

  async getTodos({ filter, page, limit }: GetTodosOptions) {
    const where = filter === 'all' 
      ? {} 
      : { completed: filter === 'completed' };

    const [items, total] = await Promise.all([
      this.prisma.todo.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.todo.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      hasMore: page * limit < total,
    };
  }

  async getTodoById(id: string): Promise<Todo | null> {
    return this.prisma.todo.findUnique({ where: { id } });
  }

  async createTodo(text: string): Promise<Todo> {
    const trimmedText = text.trim();

    if (!trimmedText) {
      throw new ApiError('VALIDATION_ERROR', '할 일 내용을 입력해주세요.', 400);
    }

    if (trimmedText.length > 200) {
      throw new ApiError(
        'VALIDATION_ERROR',
        '할 일은 200자를 초과할 수 없습니다.',
        400,
        { text: `현재 ${trimmedText.length}자` }
      );
    }

    return this.prisma.todo.create({
      data: {
        text: trimmedText,
        completed: false,
      },
    });
  }

  async updateTodo(id: string, updates: UpdateTodoDTO): Promise<Todo | null> {
    const existing = await this.prisma.todo.findUnique({ where: { id } });
    
    if (!existing) {
      return null;
    }

    if (updates.text !== undefined) {
      const trimmedText = updates.text.trim();
      
      if (!trimmedText) {
        throw new ApiError('VALIDATION_ERROR', '할 일 내용을 입력해주세요.', 400);
      }
      
      if (trimmedText.length > 200) {
        throw new ApiError(
          'VALIDATION_ERROR',
          '할 일은 200자를 초과할 수 없습니다.',
          400
        );
      }
      
      updates.text = trimmedText;
    }

    return this.prisma.todo.update({
      where: { id },
      data: {
        ...updates,
        updatedAt: new Date(),
      },
    });
  }

  async deleteTodo(id: string): Promise<boolean> {
    try {
      await this.prisma.todo.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }

  async clearCompleted(): Promise<number> {
    const result = await this.prisma.todo.deleteMany({
      where: { completed: true },
    });
    return result.count;
  }
}
```

---

## 5. 데이터베이스 스키마 (Prisma)

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"  // 개발용, 프로덕션에서는 postgresql 권장
  url      = env("DATABASE_URL")
}

model Todo {
  id        String   @id @default(cuid())
  text      String
  completed Boolean  @default(false)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([completed])
  @@index([createdAt])
}
```

---

## 6. 에러 처리

```typescript
// api/types/errors.ts

export class ApiError extends Error {
  constructor(
    public code: string,
    public override message: string,
    public statusCode: number = 500,
    public details?: Record<string, string>
  ) {
    super(message);
    this.name = 'ApiError';
  }

  toJSON() {
    return {
      code: this.code,
      message: this.message,
      ...(this.details && { details: this.details }),
    };
  }
}

// 에러 코드 상수
export const ErrorCodes = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  TODO_NOT_FOUND: 'TODO_NOT_FOUND',
  INVALID_OPERATION: 'INVALID_OPERATION',
  STORAGE_ERROR: 'STORAGE_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

// Express 에러 핸들러 미들웨어
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.toJSON(),
    });
  }

  console.error('Unexpected error:', err);
  
  return res.status(500).json({
    success: false,
    error: {
      code: ErrorCodes.INTERNAL_ERROR,
      message: '서버 오류가 발생했습니다.',
    },
  });
}
```

---

## 7. 입력 검증 미들웨어

```typescript
// api/middleware/validation.ts

import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../types/errors';

export function validateTodo(req: Request, res: Response, next: NextFunction) {
  const { text } = req.body;

  if (typeof text !== 'string') {
    return next(new ApiError('VALIDATION_ERROR', 'text 필드는 문자열이어야 합니다.', 400));
  }

  const trimmed = text.trim();

  if (!trimmed) {
    return next(new ApiError('VALIDATION_ERROR', '할 일 내용을 입력해주세요.', 400));
  }

  if (trimmed.length > 200) {
    return next(new ApiError(
      'VALIDATION_ERROR',
      '할 일은 200자를 초과할 수 없습니다.',
      400,
      { maxLength: '200', currentLength: String(trimmed.length) }
    ));
  }

  req.body.text = trimmed;
  next();
}

export function validateUpdateTodo(req: Request, res: Response, next: NextFunction) {
  const { text, completed } = req.body;

  if (text !== undefined && typeof text !== 'string') {
    return next(new ApiError('VALIDATION_ERROR', 'text 필드는 문자열이어야 합니다.', 400));
  }

  if (completed !== undefined && typeof completed !== 'boolean') {
    return next(new ApiError('VALIDATION_ERROR', 'completed 필드는 boolean이어야 합니다.', 400));
  }

  if (text !== undefined) {
    const trimmed = text.trim();
    
    if (!trimmed) {
      return next(new ApiError('VALIDATION_ERROR', '할 일 내용을 입력해주세요.', 400));
    }
    
    if (trimmed.length > 200) {
      return next(new ApiError('VALIDATION_ERROR', '할 일은 200자를 초과할 수 없습니다.', 400));
    }
    
    req.body.text = trimmed;
  }

  next();
}
```

---

## API 요약표 (Frontend 연동용)

| Method | Endpoint | Request Body | Response | 상태 코드 |
|--------|----------|--------------|----------|-----------|
| GET | `/api/todos` | - | `{ items: Todo[], total, page, limit, hasMore }` | 200 |
| GET | `/api/todos/:id` | - | `Todo` | 200, 404 |
| POST | `/api/todos` | `{ text: string }` | `Todo` | 201, 400 |
| PATCH | `/api/todos/:id` | `{ text?: string, completed?: boolean }` | `Todo` | 200, 400, 404 |
| DELETE | `/api/todos/:id` | - | - | 204, 404 |
| DELETE | `/api/todos?completed=true` | - | `{ deletedCount: number }` | 200, 400 |

---

현재 명세 기준으로는 **`services/storage.ts`**, **`hooks/useTodos.ts`**, **`types/todo.ts`** 세 파일이 Frontend 에이전트가 바로 사용할 수 있는 산출물입니다. REST API 부분은 향후 서버 기반으로 전환할 때 참조용으로 활용하면 됩니다.
