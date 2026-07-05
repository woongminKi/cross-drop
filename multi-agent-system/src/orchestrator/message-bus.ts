import { EventEmitter } from 'events';
import type { AgentMessage, AgentRole } from '../agents/types.js';

export type MessageHandler = (message: AgentMessage) => void | Promise<void>;

export class MessageBus extends EventEmitter {
  private subscriptions: Map<string, Set<MessageHandler>> = new Map();
  private messageHistory: AgentMessage[] = [];
  private maxHistorySize: number = 1000;

  subscribe(target: AgentRole | 'orchestrator' | 'all', handler: MessageHandler): () => void {
    if (!this.subscriptions.has(target)) {
      this.subscriptions.set(target, new Set());
    }
    this.subscriptions.get(target)!.add(handler);

    return () => {
      this.subscriptions.get(target)?.delete(handler);
    };
  }

  async publish(message: AgentMessage): Promise<void> {
    this.messageHistory.push(message);

    if (this.messageHistory.length > this.maxHistorySize) {
      this.messageHistory = this.messageHistory.slice(-this.maxHistorySize);
    }

    this.emit('message', message);

    const handlers = this.subscriptions.get(message.to) ?? new Set();
    const allHandlers = this.subscriptions.get('all') ?? new Set();

    const allTargetHandlers = new Set([...handlers, ...allHandlers]);

    for (const handler of allTargetHandlers) {
      try {
        await handler(message);
      } catch (error) {
        this.emit('error', { message, error });
      }
    }
  }

  broadcast(
    from: AgentRole | 'orchestrator',
    content: string,
    type: AgentMessage['type'] = 'task'
  ): void {
    const message: AgentMessage = {
      from,
      to: 'all',
      type,
      content,
    };
    this.publish(message);
  }

  getHistory(filter?: {
    from?: AgentRole | 'orchestrator' | 'user';
    to?: AgentRole | 'orchestrator' | 'all';
    type?: AgentMessage['type'];
    limit?: number;
  }): AgentMessage[] {
    let history = [...this.messageHistory];

    if (filter?.from) {
      history = history.filter((m) => m.from === filter.from);
    }
    if (filter?.to) {
      history = history.filter((m) => m.to === filter.to);
    }
    if (filter?.type) {
      history = history.filter((m) => m.type === filter.type);
    }
    if (filter?.limit) {
      history = history.slice(-filter.limit);
    }

    return history;
  }

  clearHistory(): void {
    this.messageHistory = [];
  }

  getConversationBetween(
    agent1: AgentRole | 'orchestrator' | 'user',
    agent2: AgentRole | 'orchestrator'
  ): AgentMessage[] {
    return this.messageHistory.filter(
      (m) =>
        (m.from === agent1 && m.to === agent2) ||
        (m.from === agent2 && m.to === agent1)
    );
  }
}
