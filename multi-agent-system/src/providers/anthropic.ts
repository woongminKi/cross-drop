import Anthropic from '@anthropic-ai/sdk';
import { BaseLLMProvider } from './base.js';
import type {
  CompletionRequest,
  CompletionResponse,
  Message,
  ProviderConfig,
  ProviderInfo,
  StreamChunk,
  ToolDefinition,
} from './types.js';

export class AnthropicProvider extends BaseLLMProvider {
  private client: Anthropic;

  constructor(config: ProviderConfig) {
    super(config);
    this.validateConfig();
    this.client = new Anthropic({
      apiKey: this.config.apiKey,
      baseURL: this.config.baseUrl,
      timeout: this.config.timeout ?? 60000,
      maxRetries: this.config.maxRetries ?? 3,
    });
  }

  get info(): ProviderInfo {
    return {
      name: 'Anthropic',
      type: 'anthropic',
      models: [
        'claude-opus-4-5-20251101',
        'claude-sonnet-4-20250514',
        'claude-3-5-sonnet-20241022',
        'claude-3-5-haiku-20241022',
      ],
      defaultModel: 'claude-sonnet-4-20250514',
    };
  }

  async complete(request: CompletionRequest): Promise<CompletionResponse> {
    const { systemPrompt, messages } = this.convertMessages(request.messages);
    const tools = this.convertTools(request.tools);

    const response = await this.client.messages.create({
      model: this.config.model,
      max_tokens: request.maxTokens ?? 4096,
      system: systemPrompt,
      messages,
      tools,
      temperature: request.temperature,
      stop_sequences: request.stopSequences,
    });

    let content = '';
    const toolCalls: CompletionResponse['toolCalls'] = [];

    for (const block of response.content) {
      if (block.type === 'text') {
        content += block.text;
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          id: block.id,
          type: 'function',
          function: {
            name: block.name,
            arguments: JSON.stringify(block.input),
          },
        });
      }
    }

    return {
      content,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      finishReason: this.mapStopReason(response.stop_reason),
      usage: {
        promptTokens: response.usage.input_tokens,
        completionTokens: response.usage.output_tokens,
        totalTokens: response.usage.input_tokens + response.usage.output_tokens,
      },
    };
  }

  async *stream(request: CompletionRequest): AsyncIterable<StreamChunk> {
    const { systemPrompt, messages } = this.convertMessages(request.messages);
    const tools = this.convertTools(request.tools);

    const stream = this.client.messages.stream({
      model: this.config.model,
      max_tokens: request.maxTokens ?? 4096,
      system: systemPrompt,
      messages,
      tools,
      temperature: request.temperature,
      stop_sequences: request.stopSequences,
    });

    let currentToolCall: {
      id: string;
      name: string;
      arguments: string;
    } | null = null;

    for await (const event of stream) {
      if (event.type === 'content_block_start') {
        if (event.content_block.type === 'tool_use') {
          currentToolCall = {
            id: event.content_block.id,
            name: event.content_block.name,
            arguments: '',
          };
        }
      } else if (event.type === 'content_block_delta') {
        if (event.delta.type === 'text_delta') {
          yield { type: 'text', content: event.delta.text };
        } else if (
          event.delta.type === 'input_json_delta' &&
          currentToolCall
        ) {
          currentToolCall.arguments += event.delta.partial_json;
          yield {
            type: 'tool_call',
            toolCall: {
              id: currentToolCall.id,
              type: 'function',
              function: {
                name: currentToolCall.name,
                arguments: currentToolCall.arguments,
              },
            },
          };
        }
      } else if (event.type === 'content_block_stop') {
        currentToolCall = null;
      } else if (event.type === 'message_stop') {
        yield { type: 'done' };
      }
    }
  }

  private convertMessages(messages: Message[]): {
    systemPrompt: string;
    messages: Anthropic.MessageParam[];
  } {
    let systemPrompt = '';
    const convertedMessages: Anthropic.MessageParam[] = [];

    for (const msg of messages) {
      if (msg.role === 'system') {
        systemPrompt = msg.content;
        continue;
      }

      if (msg.role === 'user') {
        convertedMessages.push({
          role: 'user',
          content: msg.content,
        });
      } else if (msg.role === 'assistant') {
        const content: Anthropic.ContentBlock[] = [];

        if (msg.content) {
          content.push({ type: 'text', text: msg.content });
        }

        if (msg.toolCalls) {
          for (const tc of msg.toolCalls) {
            content.push({
              type: 'tool_use',
              id: tc.id,
              name: tc.function.name,
              input: JSON.parse(tc.function.arguments || '{}'),
            });
          }
        }

        convertedMessages.push({
          role: 'assistant',
          content,
        });
      } else if (msg.role === 'tool') {
        convertedMessages.push({
          role: 'user',
          content: [
            {
              type: 'tool_result',
              tool_use_id: msg.toolCallId!,
              content: msg.content,
            },
          ],
        });
      }
    }

    return { systemPrompt, messages: convertedMessages };
  }

  private convertTools(
    tools?: ToolDefinition[]
  ): Anthropic.Tool[] | undefined {
    if (!tools || tools.length === 0) return undefined;

    return tools.map((tool) => ({
      name: tool.function.name,
      description: tool.function.description,
      input_schema: tool.function
        .parameters as Anthropic.Tool.InputSchema,
    }));
  }

  private mapStopReason(
    reason: string | null
  ): CompletionResponse['finishReason'] {
    switch (reason) {
      case 'end_turn':
        return 'stop';
      case 'tool_use':
        return 'tool_calls';
      case 'max_tokens':
        return 'length';
      default:
        return 'stop';
    }
  }
}
