import type {
  CompletionRequest,
  CompletionResponse,
  ProviderConfig,
  ProviderInfo,
  StreamChunk,
} from './types.js';

export abstract class BaseLLMProvider {
  protected config: ProviderConfig;

  constructor(config: ProviderConfig) {
    this.config = config;
  }

  abstract get info(): ProviderInfo;

  abstract complete(request: CompletionRequest): Promise<CompletionResponse>;

  abstract stream(
    request: CompletionRequest
  ): AsyncIterable<StreamChunk>;

  get model(): string {
    return this.config.model;
  }

  protected validateConfig(): void {
    if (!this.config.apiKey) {
      throw new Error(`API key is required for ${this.info.name}`);
    }
  }
}
