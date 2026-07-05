import type { AgentRole } from '../agents/types.js';
import type { ProjectPhase } from './state.js';

export interface WorkflowStep {
  phase: ProjectPhase;
  agent: AgentRole;
  name: string;
  description: string;
  requiredArtifacts?: string[];
  outputArtifacts?: string[];
  optional?: boolean;
}

export interface Workflow {
  name: string;
  description: string;
  steps: WorkflowStep[];
}

export const DEFAULT_WORKFLOW: Workflow = {
  name: 'Standard Development Workflow',
  description: 'A complete workflow from planning to deployment',
  steps: [
    {
      phase: 'planning',
      agent: 'planner',
      name: 'Requirements Analysis',
      description: 'Analyze user requirements and create feature specifications',
      outputArtifacts: ['spec', 'architecture'],
    },
    {
      phase: 'planning',
      agent: 'planner',
      name: 'Task Breakdown',
      description: 'Break down work into tasks and assign to agents',
      requiredArtifacts: ['spec'],
      outputArtifacts: ['tasks'],
    },
    {
      phase: 'design',
      agent: 'designer',
      name: 'Design System',
      description: 'Create design system and UI components',
      requiredArtifacts: ['spec'],
      outputArtifacts: ['design-system', 'wireframes'],
    },
    {
      phase: 'design',
      agent: 'designer',
      name: 'Component Specifications',
      description: 'Create detailed component specifications',
      requiredArtifacts: ['design-system'],
      outputArtifacts: ['component-specs'],
    },
    {
      phase: 'development',
      agent: 'backend',
      name: 'API Development',
      description: 'Design and implement backend APIs',
      requiredArtifacts: ['spec', 'architecture'],
      outputArtifacts: ['api-endpoints', 'database-schema'],
    },
    {
      phase: 'development',
      agent: 'frontend',
      name: 'UI Implementation',
      description: 'Implement React components and pages',
      requiredArtifacts: ['component-specs', 'api-endpoints'],
      outputArtifacts: ['components', 'pages'],
    },
    {
      phase: 'testing',
      agent: 'qa',
      name: 'Code Review',
      description: 'Review code for quality and security',
      requiredArtifacts: ['components', 'api-endpoints'],
      outputArtifacts: ['review-report'],
    },
    {
      phase: 'testing',
      agent: 'qa',
      name: 'Test Creation',
      description: 'Write unit and integration tests',
      requiredArtifacts: ['components', 'api-endpoints'],
      outputArtifacts: ['tests'],
    },
    {
      phase: 'review',
      agent: 'planner',
      name: 'Final Review',
      description: 'Review completed work against requirements',
      requiredArtifacts: ['tests', 'review-report'],
      outputArtifacts: ['final-report'],
    },
  ],
};

export const QUICK_PROTOTYPE_WORKFLOW: Workflow = {
  name: 'Quick Prototype Workflow',
  description: 'Fast workflow for rapid prototyping',
  steps: [
    {
      phase: 'planning',
      agent: 'planner',
      name: 'Quick Planning',
      description: 'Quick requirements analysis and basic architecture',
      outputArtifacts: ['spec'],
    },
    {
      phase: 'development',
      agent: 'frontend',
      name: 'UI Prototype',
      description: 'Create UI prototype with basic styling',
      requiredArtifacts: ['spec'],
      outputArtifacts: ['components'],
    },
    {
      phase: 'development',
      agent: 'backend',
      name: 'API Skeleton',
      description: 'Create basic API structure',
      requiredArtifacts: ['spec'],
      outputArtifacts: ['api-endpoints'],
      optional: true,
    },
  ],
};

export const FRONTEND_ONLY_WORKFLOW: Workflow = {
  name: 'Frontend Only Workflow',
  description: 'Workflow for frontend-only projects',
  steps: [
    {
      phase: 'planning',
      agent: 'planner',
      name: 'Requirements',
      description: 'Analyze UI requirements',
      outputArtifacts: ['spec'],
    },
    {
      phase: 'design',
      agent: 'designer',
      name: 'UI Design',
      description: 'Create design system and component specs',
      requiredArtifacts: ['spec'],
      outputArtifacts: ['design-system', 'component-specs'],
    },
    {
      phase: 'development',
      agent: 'frontend',
      name: 'Implementation',
      description: 'Implement React components',
      requiredArtifacts: ['component-specs'],
      outputArtifacts: ['components'],
    },
    {
      phase: 'testing',
      agent: 'qa',
      name: 'Testing',
      description: 'Review and test components',
      requiredArtifacts: ['components'],
      outputArtifacts: ['tests'],
    },
  ],
};

export const WORKFLOWS: Record<string, Workflow> = {
  default: DEFAULT_WORKFLOW,
  quick: QUICK_PROTOTYPE_WORKFLOW,
  frontend: FRONTEND_ONLY_WORKFLOW,
};

export class WorkflowManager {
  private workflow: Workflow;
  private currentStepIndex: number = 0;

  constructor(workflowName: string = 'default') {
    this.workflow = WORKFLOWS[workflowName] || DEFAULT_WORKFLOW;
  }

  getWorkflow(): Workflow {
    return this.workflow;
  }

  getCurrentStep(): WorkflowStep | null {
    return this.workflow.steps[this.currentStepIndex] || null;
  }

  getNextStep(): WorkflowStep | null {
    return this.workflow.steps[this.currentStepIndex + 1] || null;
  }

  advance(): WorkflowStep | null {
    if (this.currentStepIndex < this.workflow.steps.length - 1) {
      this.currentStepIndex++;
      return this.getCurrentStep();
    }
    return null;
  }

  reset(): void {
    this.currentStepIndex = 0;
  }

  isComplete(): boolean {
    return this.currentStepIndex >= this.workflow.steps.length - 1;
  }

  getProgress(): { current: number; total: number; percentage: number } {
    const total = this.workflow.steps.length;
    const current = this.currentStepIndex + 1;
    return {
      current,
      total,
      percentage: Math.round((current / total) * 100),
    };
  }

  getStepsByPhase(phase: ProjectPhase): WorkflowStep[] {
    return this.workflow.steps.filter((s) => s.phase === phase);
  }

  getStepsByAgent(agent: AgentRole): WorkflowStep[] {
    return this.workflow.steps.filter((s) => s.agent === agent);
  }
}
