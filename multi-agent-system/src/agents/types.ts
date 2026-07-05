import type { Message, Tool, ToolDefinition, ToolResult } from '../providers/types.js';

export type AgentRole =
  | 'planner'
  | 'designer'
  | 'frontend'
  | 'backend'
  | 'qa';

export type AgentStatus = 'idle' | 'thinking' | 'executing' | 'waiting' | 'done' | 'error';

export interface AgentConfig {
  role: AgentRole;
  name: string;
  description: string;
  systemPrompt: string;
  temperature: number;
  tools?: Tool[];
}

export interface AgentState {
  status: AgentStatus;
  currentTask?: string;
  history: Message[];
  context: Record<string, unknown>;
  lastError?: string;
}

export interface AgentOutput {
  content: string;
  toolCalls?: ToolResult[];
  artifacts?: Artifact[];
  nextAgent?: AgentRole;
  isComplete: boolean;
}

export interface Artifact {
  type: 'code' | 'design' | 'document' | 'schema' | 'test';
  name: string;
  content: string;
  language?: string;
  path?: string;
}

export interface AgentMessage {
  from: AgentRole | 'orchestrator' | 'user';
  to: AgentRole | 'orchestrator' | 'all';
  type: 'task' | 'response' | 'feedback' | 'handoff';
  content: string;
  artifacts?: Artifact[];
  metadata?: Record<string, unknown>;
}

export interface ToolHandler {
  tool: Tool;
  definition: ToolDefinition;
  execute: (args: Record<string, unknown>) => Promise<string>;
}
