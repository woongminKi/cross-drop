import { BaseLLMProvider } from './base.js';
import { OpenAIProvider } from './openai.js';
import { AnthropicProvider } from './anthropic.js';
import type { ProviderConfig, ProviderType } from './types.js';

export * from './types.js';
export * from './base.js';
export { OpenAIProvider } from './openai.js';
export { AnthropicProvider } from './anthropic.js';

export function createProvider(
  type: ProviderType,
  config: ProviderConfig
): BaseLLMProvider {
  switch (type) {
    case 'openai':
      return new OpenAIProvider(config);
    case 'anthropic':
      return new AnthropicProvider(config);
    default:
      throw new Error(`Unknown provider type: ${type}`);
  }
}

export function getDefaultModel(type: ProviderType): string {
  switch (type) {
    case 'openai':
      return 'gpt-4o';
    case 'anthropic':
      return 'claude-sonnet-4-20250514';
    default:
      throw new Error(`Unknown provider type: ${type}`);
  }
}
