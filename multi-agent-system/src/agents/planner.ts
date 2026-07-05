import { z } from 'zod';
import type { BaseLLMProvider } from '../providers/base.js';
import { BaseAgent } from './base.js';
import type { AgentConfig } from './types.js';
import { PLANNER_PROMPT } from '../prompts/index.js';

export class PlannerAgent extends BaseAgent {
  constructor(provider: BaseLLMProvider, customPrompt?: string) {
    const config: AgentConfig = {
      role: 'planner',
      name: 'Planner',
      description:
        'Analyzes requirements, creates feature specifications, and designs system architecture',
      systemPrompt: customPrompt || PLANNER_PROMPT,
      temperature: 0.7,
    };
    super(provider, config);
  }

  protected registerTools(): void {
    this.registerTool({
      tool: {
        name: 'create_spec',
        description: 'Create a feature specification document',
        parameters: z.object({
          title: z.string().describe('Title of the feature'),
          description: z.string().describe('Detailed description'),
          requirements: z
            .array(z.string())
            .describe('List of functional requirements'),
          nonFunctional: z
            .array(z.string())
            .optional()
            .describe('Non-functional requirements'),
          acceptanceCriteria: z
            .array(z.string())
            .describe('Acceptance criteria'),
        }),
      },
      definition: this.createToolDefinition(
        'create_spec',
        'Create a feature specification document',
        z.object({
          title: z.string().describe('Title of the feature'),
          description: z.string().describe('Detailed description'),
          requirements: z
            .array(z.string())
            .describe('List of functional requirements'),
          nonFunctional: z
            .array(z.string())
            .optional()
            .describe('Non-functional requirements'),
          acceptanceCriteria: z
            .array(z.string())
            .describe('Acceptance criteria'),
        })
      ),
      execute: async (args) => {
        const spec = args as {
          title: string;
          description: string;
          requirements: string[];
          nonFunctional?: string[];
          acceptanceCriteria: string[];
        };
        return this.formatSpec(spec);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_architecture',
        description: 'Create a system architecture document',
        parameters: z.object({
          overview: z.string().describe('Architecture overview'),
          components: z
            .array(
              z.object({
                name: z.string(),
                description: z.string(),
                responsibilities: z.array(z.string()),
              })
            )
            .describe('System components'),
          dataFlow: z.string().describe('Description of data flow'),
          techStack: z
            .object({
              frontend: z.array(z.string()).optional(),
              backend: z.array(z.string()).optional(),
              database: z.array(z.string()).optional(),
              other: z.array(z.string()).optional(),
            })
            .describe('Technology stack'),
        }),
      },
      definition: this.createToolDefinition(
        'create_architecture',
        'Create a system architecture document',
        z.object({
          overview: z.string().describe('Architecture overview'),
          components: z
            .array(
              z.object({
                name: z.string(),
                description: z.string(),
                responsibilities: z.array(z.string()),
              })
            )
            .describe('System components'),
          dataFlow: z.string().describe('Description of data flow'),
          techStack: z
            .object({
              frontend: z.array(z.string()).optional(),
              backend: z.array(z.string()).optional(),
              database: z.array(z.string()).optional(),
              other: z.array(z.string()).optional(),
            })
            .describe('Technology stack'),
        })
      ),
      execute: async (args) => {
        const arch = args as {
          overview: string;
          components: Array<{
            name: string;
            description: string;
            responsibilities: string[];
          }>;
          dataFlow: string;
          techStack: {
            frontend?: string[];
            backend?: string[];
            database?: string[];
            other?: string[];
          };
        };
        return this.formatArchitecture(arch);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_task_breakdown',
        description: 'Break down work into tasks for other agents',
        parameters: z.object({
          tasks: z.array(
            z.object({
              id: z.string(),
              title: z.string(),
              description: z.string(),
              assignTo: z.enum(['designer', 'frontend', 'backend', 'qa']),
              dependencies: z.array(z.string()).optional(),
              priority: z.enum(['high', 'medium', 'low']),
            })
          ),
        }),
      },
      definition: this.createToolDefinition(
        'create_task_breakdown',
        'Break down work into tasks for other agents',
        z.object({
          tasks: z.array(
            z.object({
              id: z.string(),
              title: z.string(),
              description: z.string(),
              assignTo: z.enum(['designer', 'frontend', 'backend', 'qa']),
              dependencies: z.array(z.string()).optional(),
              priority: z.enum(['high', 'medium', 'low']),
            })
          ),
        })
      ),
      execute: async (args) => {
        const { tasks } = args as {
          tasks: Array<{
            id: string;
            title: string;
            description: string;
            assignTo: string;
            dependencies?: string[];
            priority: string;
          }>;
        };
        return this.formatTaskBreakdown(tasks);
      },
    });
  }

  private formatSpec(spec: {
    title: string;
    description: string;
    requirements: string[];
    nonFunctional?: string[];
    acceptanceCriteria: string[];
  }): string {
    let output = `# Feature Specification: ${spec.title}\n\n`;
    output += `## Description\n${spec.description}\n\n`;
    output += `## Functional Requirements\n`;
    spec.requirements.forEach((req, i) => {
      output += `${i + 1}. ${req}\n`;
    });
    if (spec.nonFunctional && spec.nonFunctional.length > 0) {
      output += `\n## Non-Functional Requirements\n`;
      spec.nonFunctional.forEach((req, i) => {
        output += `${i + 1}. ${req}\n`;
      });
    }
    output += `\n## Acceptance Criteria\n`;
    spec.acceptanceCriteria.forEach((criteria, i) => {
      output += `${i + 1}. ${criteria}\n`;
    });
    return output;
  }

  private formatArchitecture(arch: {
    overview: string;
    components: Array<{
      name: string;
      description: string;
      responsibilities: string[];
    }>;
    dataFlow: string;
    techStack: {
      frontend?: string[];
      backend?: string[];
      database?: string[];
      other?: string[];
    };
  }): string {
    let output = `# System Architecture\n\n`;
    output += `## Overview\n${arch.overview}\n\n`;
    output += `## Components\n`;
    arch.components.forEach((comp) => {
      output += `\n### ${comp.name}\n`;
      output += `${comp.description}\n\n`;
      output += `**Responsibilities:**\n`;
      comp.responsibilities.forEach((r) => {
        output += `- ${r}\n`;
      });
    });
    output += `\n## Data Flow\n${arch.dataFlow}\n\n`;
    output += `## Technology Stack\n`;
    if (arch.techStack.frontend) {
      output += `- **Frontend:** ${arch.techStack.frontend.join(', ')}\n`;
    }
    if (arch.techStack.backend) {
      output += `- **Backend:** ${arch.techStack.backend.join(', ')}\n`;
    }
    if (arch.techStack.database) {
      output += `- **Database:** ${arch.techStack.database.join(', ')}\n`;
    }
    if (arch.techStack.other) {
      output += `- **Other:** ${arch.techStack.other.join(', ')}\n`;
    }
    return output;
  }

  private formatTaskBreakdown(
    tasks: Array<{
      id: string;
      title: string;
      description: string;
      assignTo: string;
      dependencies?: string[];
      priority: string;
    }>
  ): string {
    let output = `# Task Breakdown\n\n`;
    tasks.forEach((task) => {
      output += `## [${task.id}] ${task.title}\n`;
      output += `- **Assigned to:** ${task.assignTo}\n`;
      output += `- **Priority:** ${task.priority}\n`;
      if (task.dependencies && task.dependencies.length > 0) {
        output += `- **Dependencies:** ${task.dependencies.join(', ')}\n`;
      }
      output += `\n${task.description}\n\n`;
    });
    return output;
  }
}
