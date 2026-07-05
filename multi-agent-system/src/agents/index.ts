export * from './types.js';
export * from './base.js';
export { PlannerAgent } from './planner.js';
export { DesignerAgent } from './designer.js';
export { FrontendAgent } from './frontend.js';
export { BackendAgent } from './backend.js';
export { QAAgent } from './qa.js';

import type { BaseLLMProvider } from '../providers/base.js';
import type { AgentRole } from './types.js';
import { BaseAgent } from './base.js';
import { PlannerAgent } from './planner.js';
import { DesignerAgent } from './designer.js';
import { FrontendAgent } from './frontend.js';
import { BackendAgent } from './backend.js';
import { QAAgent } from './qa.js';

export function createAgent(
  role: AgentRole,
  provider: BaseLLMProvider,
  customPrompt?: string
): BaseAgent {
  switch (role) {
    case 'planner':
      return new PlannerAgent(provider, customPrompt);
    case 'designer':
      return new DesignerAgent(provider, customPrompt);
    case 'frontend':
      return new FrontendAgent(provider, customPrompt);
    case 'backend':
      return new BackendAgent(provider, customPrompt);
    case 'qa':
      return new QAAgent(provider, customPrompt);
    default:
      throw new Error(`Unknown agent role: ${role}`);
  }
}

export const AGENT_ROLES: AgentRole[] = [
  'planner',
  'designer',
  'frontend',
  'backend',
  'qa',
];
