import type { Message } from '../providers/types.js';
import type { Artifact } from '../agents/types.js';

export interface MemoryEntry {
  id: string;
  timestamp: Date;
  type: 'message' | 'artifact' | 'context';
  content: string;
  metadata?: Record<string, unknown>;
}

export interface ConversationMemory {
  messages: Message[];
  artifacts: Artifact[];
  context: Record<string, unknown>;
}

export class MemoryManager {
  private shortTermMemory: MemoryEntry[] = [];
  private longTermMemory: Map<string, MemoryEntry[]> = new Map();
  private maxShortTermSize: number;
  private maxLongTermSize: number;

  constructor(maxShortTermSize = 100, maxLongTermSize = 1000) {
    this.maxShortTermSize = maxShortTermSize;
    this.maxLongTermSize = maxLongTermSize;
  }

  private generateId(): string {
    return `mem_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  addToShortTerm(entry: Omit<MemoryEntry, 'id' | 'timestamp'>): MemoryEntry {
    const fullEntry: MemoryEntry = {
      ...entry,
      id: this.generateId(),
      timestamp: new Date(),
    };

    this.shortTermMemory.push(fullEntry);

    if (this.shortTermMemory.length > this.maxShortTermSize) {
      const overflow = this.shortTermMemory.splice(
        0,
        this.shortTermMemory.length - this.maxShortTermSize
      );
      this.archiveToLongTerm(overflow);
    }

    return fullEntry;
  }

  private archiveToLongTerm(entries: MemoryEntry[]): void {
    for (const entry of entries) {
      const key = entry.type;
      if (!this.longTermMemory.has(key)) {
        this.longTermMemory.set(key, []);
      }
      const typeMemory = this.longTermMemory.get(key)!;
      typeMemory.push(entry);

      if (typeMemory.length > this.maxLongTermSize) {
        typeMemory.splice(0, typeMemory.length - this.maxLongTermSize);
      }
    }
  }

  getShortTermMemory(limit?: number): MemoryEntry[] {
    if (limit) {
      return this.shortTermMemory.slice(-limit);
    }
    return [...this.shortTermMemory];
  }

  getLongTermMemory(type?: MemoryEntry['type']): MemoryEntry[] {
    if (type) {
      return this.longTermMemory.get(type) || [];
    }
    return Array.from(this.longTermMemory.values()).flat();
  }

  search(query: string, options?: {
    type?: MemoryEntry['type'];
    limit?: number;
    includeArchived?: boolean;
  }): MemoryEntry[] {
    const searchIn: MemoryEntry[] = [];

    if (options?.type) {
      searchIn.push(
        ...this.shortTermMemory.filter((e) => e.type === options.type)
      );
      if (options.includeArchived) {
        searchIn.push(...(this.longTermMemory.get(options.type) || []));
      }
    } else {
      searchIn.push(...this.shortTermMemory);
      if (options?.includeArchived) {
        searchIn.push(...this.getLongTermMemory());
      }
    }

    const queryLower = query.toLowerCase();
    const results = searchIn.filter((entry) =>
      entry.content.toLowerCase().includes(queryLower)
    );

    if (options?.limit) {
      return results.slice(-options.limit);
    }
    return results;
  }

  clear(): void {
    this.shortTermMemory = [];
    this.longTermMemory.clear();
  }

  summarize(): string {
    const shortTermCount = this.shortTermMemory.length;
    const longTermCount = this.getLongTermMemory().length;
    const types = Array.from(this.longTermMemory.keys());

    return `Memory Summary:
- Short-term entries: ${shortTermCount}
- Long-term entries: ${longTermCount}
- Types: ${types.join(', ') || 'none'}`;
  }
}

export class ConversationHistory {
  private history: Map<string, ConversationMemory> = new Map();

  getOrCreate(conversationId: string): ConversationMemory {
    if (!this.history.has(conversationId)) {
      this.history.set(conversationId, {
        messages: [],
        artifacts: [],
        context: {},
      });
    }
    return this.history.get(conversationId)!;
  }

  addMessage(conversationId: string, message: Message): void {
    const memory = this.getOrCreate(conversationId);
    memory.messages.push(message);
  }

  addArtifact(conversationId: string, artifact: Artifact): void {
    const memory = this.getOrCreate(conversationId);
    memory.artifacts.push(artifact);
  }

  setContext(conversationId: string, key: string, value: unknown): void {
    const memory = this.getOrCreate(conversationId);
    memory.context[key] = value;
  }

  getMessages(
    conversationId: string,
    limit?: number
  ): Message[] {
    const memory = this.history.get(conversationId);
    if (!memory) return [];
    if (limit) return memory.messages.slice(-limit);
    return [...memory.messages];
  }

  getArtifacts(conversationId: string): Artifact[] {
    const memory = this.history.get(conversationId);
    if (!memory) return [];
    return [...memory.artifacts];
  }

  clear(conversationId: string): void {
    this.history.delete(conversationId);
  }

  clearAll(): void {
    this.history.clear();
  }

  export(conversationId: string): string {
    const memory = this.history.get(conversationId);
    if (!memory) return '{}';
    return JSON.stringify(memory, null, 2);
  }

  import(conversationId: string, json: string): void {
    const memory = JSON.parse(json) as ConversationMemory;
    this.history.set(conversationId, memory);
  }
}
