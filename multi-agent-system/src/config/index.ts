import Conf from 'conf';
import { config as dotenvConfig } from 'dotenv';
import type { ProviderType } from '../providers/types.js';

dotenvConfig();

export interface AppConfig {
  provider: ProviderType;
  model: string;
  openaiApiKey?: string;
  anthropicApiKey?: string;
  temperature: number;
  maxTokens: number;
  workflow: string;
}

const schema = {
  provider: {
    type: 'string' as const,
    default: 'openai',
  },
  model: {
    type: 'string' as const,
    default: 'gpt-4o',
  },
  openaiApiKey: {
    type: 'string' as const,
    default: '',
  },
  anthropicApiKey: {
    type: 'string' as const,
    default: '',
  },
  temperature: {
    type: 'number' as const,
    default: 0.7,
    minimum: 0,
    maximum: 2,
  },
  maxTokens: {
    type: 'number' as const,
    default: 4096,
  },
  workflow: {
    type: 'string' as const,
    default: 'default',
  },
};

class ConfigManager {
  private conf: Conf<AppConfig>;

  constructor() {
    this.conf = new Conf<AppConfig>({
      projectName: 'multi-agent-system',
      schema,
    });

    this.loadEnvVariables();
  }

  private loadEnvVariables(): void {
    if (process.env.OPENAI_API_KEY && !this.conf.get('openaiApiKey')) {
      this.conf.set('openaiApiKey', process.env.OPENAI_API_KEY);
    }
    if (process.env.ANTHROPIC_API_KEY && !this.conf.get('anthropicApiKey')) {
      this.conf.set('anthropicApiKey', process.env.ANTHROPIC_API_KEY);
    }
    if (process.env.DEFAULT_PROVIDER) {
      this.conf.set('provider', process.env.DEFAULT_PROVIDER as ProviderType);
    }
    if (process.env.DEFAULT_MODEL) {
      this.conf.set('model', process.env.DEFAULT_MODEL);
    }
  }

  get<K extends keyof AppConfig>(key: K): AppConfig[K] {
    return this.conf.get(key);
  }

  set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void {
    this.conf.set(key, value);
  }

  getAll(): AppConfig {
    return this.conf.store;
  }

  reset(): void {
    this.conf.clear();
    this.loadEnvVariables();
  }

  getApiKey(provider?: ProviderType): string {
    const p = provider || this.get('provider');
    if (p === 'openai') {
      return this.get('openaiApiKey') || process.env.OPENAI_API_KEY || '';
    }
    return this.get('anthropicApiKey') || process.env.ANTHROPIC_API_KEY || '';
  }

  isConfigured(): boolean {
    const provider = this.get('provider');
    return !!this.getApiKey(provider);
  }

  getConfigPath(): string {
    return this.conf.path;
  }
}

export const configManager = new ConfigManager();
export default configManager;
