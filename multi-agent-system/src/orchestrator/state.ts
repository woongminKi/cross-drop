import type { AgentRole, Artifact } from '../agents/types.js';

export type ProjectPhase =
  | 'planning'
  | 'design'
  | 'development'
  | 'testing'
  | 'review'
  | 'complete';

export type TaskStatus = 'pending' | 'in_progress' | 'blocked' | 'completed' | 'failed';

export interface Task {
  id: string;
  title: string;
  description: string;
  assignedTo: AgentRole;
  status: TaskStatus;
  priority: 'high' | 'medium' | 'low';
  dependencies: string[];
  artifacts: Artifact[];
  createdAt: Date;
  updatedAt: Date;
  completedAt?: Date;
}

export interface ProjectState {
  id: string;
  name: string;
  description: string;
  phase: ProjectPhase;
  requirements: string;
  tasks: Task[];
  artifacts: Artifact[];
  context: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class StateManager {
  private state: ProjectState;
  private listeners: Set<(state: ProjectState) => void> = new Set();

  constructor(projectName?: string, description?: string) {
    this.state = {
      id: this.generateId(),
      name: projectName || 'Untitled Project',
      description: description || '',
      phase: 'planning',
      requirements: '',
      tasks: [],
      artifacts: [],
      context: {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }

  private generateId(): string {
    return `proj_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  getState(): ProjectState {
    return { ...this.state };
  }

  subscribe(listener: (state: ProjectState) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.state.updatedAt = new Date();
    const stateCopy = this.getState();
    this.listeners.forEach((listener) => listener(stateCopy));
  }

  setRequirements(requirements: string): void {
    this.state.requirements = requirements;
    this.notify();
  }

  setPhase(phase: ProjectPhase): void {
    this.state.phase = phase;
    this.notify();
  }

  addTask(task: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'artifacts'>): Task {
    const newTask: Task = {
      ...task,
      id: `task_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      artifacts: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.state.tasks.push(newTask);
    this.notify();
    return newTask;
  }

  updateTask(taskId: string, updates: Partial<Task>): Task | null {
    const taskIndex = this.state.tasks.findIndex((t) => t.id === taskId);
    if (taskIndex === -1) return null;

    const task = this.state.tasks[taskIndex];
    const updatedTask: Task = {
      ...task,
      ...updates,
      id: task.id,
      updatedAt: new Date(),
    };

    if (updates.status === 'completed' && !updatedTask.completedAt) {
      updatedTask.completedAt = new Date();
    }

    this.state.tasks[taskIndex] = updatedTask;
    this.notify();
    return updatedTask;
  }

  getTask(taskId: string): Task | null {
    return this.state.tasks.find((t) => t.id === taskId) || null;
  }

  getTasksByAgent(agent: AgentRole): Task[] {
    return this.state.tasks.filter((t) => t.assignedTo === agent);
  }

  getTasksByStatus(status: TaskStatus): Task[] {
    return this.state.tasks.filter((t) => t.status === status);
  }

  getNextTask(agent?: AgentRole): Task | null {
    const pendingTasks = this.state.tasks.filter((t) => {
      if (t.status !== 'pending') return false;
      if (agent && t.assignedTo !== agent) return false;

      const dependenciesMet = t.dependencies.every((depId) => {
        const depTask = this.state.tasks.find((dt) => dt.id === depId);
        return depTask?.status === 'completed';
      });

      return dependenciesMet;
    });

    pendingTasks.sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    return pendingTasks[0] || null;
  }

  addArtifact(artifact: Artifact): void {
    this.state.artifacts.push(artifact);
    this.notify();
  }

  addTaskArtifact(taskId: string, artifact: Artifact): void {
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (task) {
      task.artifacts.push(artifact);
      this.notify();
    }
  }

  getArtifacts(type?: Artifact['type']): Artifact[] {
    const allArtifacts = [
      ...this.state.artifacts,
      ...this.state.tasks.flatMap((t) => t.artifacts),
    ];

    if (type) {
      return allArtifacts.filter((a) => a.type === type);
    }
    return allArtifacts;
  }

  setContext(key: string, value: unknown): void {
    this.state.context[key] = value;
    this.notify();
  }

  getContext(key: string): unknown {
    return this.state.context[key];
  }

  getProgress(): {
    total: number;
    completed: number;
    inProgress: number;
    pending: number;
    percentage: number;
  } {
    const total = this.state.tasks.length;
    const completed = this.state.tasks.filter((t) => t.status === 'completed').length;
    const inProgress = this.state.tasks.filter((t) => t.status === 'in_progress').length;
    const pending = this.state.tasks.filter((t) => t.status === 'pending').length;

    return {
      total,
      completed,
      inProgress,
      pending,
      percentage: total > 0 ? Math.round((completed / total) * 100) : 0,
    };
  }

  toJSON(): string {
    return JSON.stringify(this.state, null, 2);
  }

  static fromJSON(json: string): StateManager {
    const data = JSON.parse(json) as ProjectState;
    const manager = new StateManager(data.name, data.description);
    manager.state = {
      ...data,
      createdAt: new Date(data.createdAt),
      updatedAt: new Date(data.updatedAt),
      tasks: data.tasks.map((t) => ({
        ...t,
        createdAt: new Date(t.createdAt),
        updatedAt: new Date(t.updatedAt),
        completedAt: t.completedAt ? new Date(t.completedAt) : undefined,
      })),
    };
    return manager;
  }
}
