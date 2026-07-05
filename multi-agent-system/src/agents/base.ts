import { zodToJsonSchema } from 'zod-to-json-schema';
import type { BaseLLMProvider } from '../providers/base.js';
import type { Message, ToolCall, ToolDefinition } from '../providers/types.js';
import type {
  AgentConfig,
  AgentMessage,
  AgentOutput,
  AgentRole,
  AgentState,
  Artifact,
  ToolHandler,
} from './types.js';

export abstract class BaseAgent {
  protected provider: BaseLLMProvider;
  protected config: AgentConfig;
  protected state: AgentState;
  protected toolHandlers: Map<string, ToolHandler> = new Map();

  constructor(provider: BaseLLMProvider, config: AgentConfig) {
    this.provider = provider;
    this.config = config;
    this.state = {
      status: 'idle',
      history: [],
      context: {},
    };

    this.registerTools();
  }

  get role(): AgentRole {
    return this.config.role;
  }

  get name(): string {
    return this.config.name;
  }

  get status(): AgentState['status'] {
    return this.state.status;
  }

  protected abstract registerTools(): void;

  protected registerTool(handler: ToolHandler): void {
    this.toolHandlers.set(handler.tool.name, handler);
  }

  protected getToolDefinitions(): ToolDefinition[] {
    return Array.from(this.toolHandlers.values()).map((h) => h.definition);
  }

  async process(message: AgentMessage): Promise<AgentOutput> {
    this.state.status = 'thinking';
    this.state.currentTask = message.content;

    try {
      const userMessage: Message = {
        role: 'user',
        content: this.formatIncomingMessage(message),
      };

      this.state.history.push(userMessage);

      const messages: Message[] = [
        { role: 'system', content: this.config.systemPrompt },
        ...this.state.history,
      ];

      const response = await this.provider.complete({
        messages,
        tools: this.getToolDefinitions(),
        temperature: this.config.temperature,
      });

      let content = response.content;
      const artifacts: Artifact[] = [];

      if (response.toolCalls && response.toolCalls.length > 0) {
        this.state.status = 'executing';

        const assistantMessage: Message = {
          role: 'assistant',
          content: response.content,
          toolCalls: response.toolCalls,
        };
        this.state.history.push(assistantMessage);

        const toolResults = await this.executeTools(response.toolCalls);

        for (const result of toolResults) {
          this.state.history.push({
            role: 'tool',
            content: result.content,
            toolCallId: result.toolCallId,
          });

          const parsedArtifacts = this.parseArtifacts(result.content);
          artifacts.push(...parsedArtifacts);
        }

        const followUpResponse = await this.provider.complete({
          messages: [
            { role: 'system', content: this.config.systemPrompt },
            ...this.state.history,
          ],
          tools: this.getToolDefinitions(),
          temperature: this.config.temperature,
        });

        content = followUpResponse.content;

        this.state.history.push({
          role: 'assistant',
          content: followUpResponse.content,
        });
      } else {
        this.state.history.push({
          role: 'assistant',
          content: response.content,
        });
      }

      const output = this.parseOutput(content, artifacts);
      this.state.status = output.isComplete ? 'done' : 'waiting';

      return output;
    } catch (error) {
      this.state.status = 'error';
      this.state.lastError =
        error instanceof Error ? error.message : String(error);
      throw error;
    }
  }

  protected async executeTools(
    toolCalls: ToolCall[]
  ): Promise<{ toolCallId: string; content: string }[]> {
    const results: { toolCallId: string; content: string }[] = [];

    for (const toolCall of toolCalls) {
      const handler = this.toolHandlers.get(toolCall.function.name);

      if (!handler) {
        results.push({
          toolCallId: toolCall.id,
          content: `Error: Unknown tool "${toolCall.function.name}"`,
        });
        continue;
      }

      try {
        const args = JSON.parse(toolCall.function.arguments || '{}');
        const result = await handler.execute(args);
        results.push({
          toolCallId: toolCall.id,
          content: result,
        });
      } catch (error) {
        results.push({
          toolCallId: toolCall.id,
          content: `Error executing tool: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    }

    return results;
  }

  protected formatIncomingMessage(message: AgentMessage): string {
    let formatted = message.content;

    if (message.artifacts && message.artifacts.length > 0) {
      formatted += '\n\n## Artifacts:\n';
      for (const artifact of message.artifacts) {
        formatted += `\n### ${artifact.name} (${artifact.type})\n`;
        if (artifact.language) {
          formatted += `\`\`\`${artifact.language}\n${artifact.content}\n\`\`\`\n`;
        } else {
          formatted += `${artifact.content}\n`;
        }
      }
    }

    if (message.from !== 'user' && message.from !== 'orchestrator') {
      formatted = `[From ${message.from}]: ${formatted}`;
    }

    return formatted;
  }

  protected parseOutput(content: string, artifacts: Artifact[]): AgentOutput {
    const codeBlocks = this.extractCodeBlocks(content);
    for (const block of codeBlocks) {
      if (!artifacts.find((a) => a.content === block.content)) {
        artifacts.push(block);
      }
    }

    const nextAgentMatch = content.match(
      /\[HANDOFF:?\s*(planner|designer|frontend|backend|qa)\]/i
    );
    const nextAgent = nextAgentMatch
      ? (nextAgentMatch[1].toLowerCase() as AgentRole)
      : undefined;

    const isComplete =
      content.includes('[COMPLETE]') ||
      content.includes('[DONE]') ||
      (!nextAgent && !content.includes('[CONTINUE]'));

    return {
      content,
      artifacts,
      nextAgent,
      isComplete,
    };
  }

  protected extractCodeBlocks(content: string): Artifact[] {
    const artifacts: Artifact[] = [];
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    let match;

    while ((match = codeBlockRegex.exec(content)) !== null) {
      const language = match[1] || 'text';
      const code = match[2].trim();

      let type: Artifact['type'] = 'code';
      if (
        language === 'json' &&
        (code.includes('"type"') || code.includes('"schema"'))
      ) {
        type = 'schema';
      } else if (language === 'markdown' || language === 'md') {
        type = 'document';
      } else if (
        code.includes('describe(') ||
        code.includes('test(') ||
        code.includes('it(')
      ) {
        type = 'test';
      }

      artifacts.push({
        type,
        name: `${type}_${artifacts.length + 1}`,
        content: code,
        language,
      });
    }

    return artifacts;
  }

  protected parseArtifacts(content: string): Artifact[] {
    return this.extractCodeBlocks(content);
  }

  protected createToolDefinition(
    name: string,
    description: string,
    parameters: ToolHandler['tool']['parameters']
  ): ToolDefinition {
    return {
      type: 'function',
      function: {
        name,
        description,
        parameters: zodToJsonSchema(parameters) as Record<string, unknown>,
      },
    };
  }

  reset(): void {
    this.state = {
      status: 'idle',
      history: [],
      context: {},
    };
  }

  setContext(key: string, value: unknown): void {
    this.state.context[key] = value;
  }

  getContext(key: string): unknown {
    return this.state.context[key];
  }
}
