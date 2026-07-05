import { EventEmitter } from 'events';
import type { BaseLLMProvider } from '../providers/base.js';
import { createAgent, BaseAgent, type AgentMessage, type AgentRole, type Artifact } from '../agents/index.js';
import { MessageBus } from './message-bus.js';
import { StateManager, type ProjectPhase, type Task } from './state.js';
import { WorkflowManager, type WorkflowStep } from './workflow.js';

export * from './message-bus.js';
export * from './state.js';
export * from './workflow.js';

export interface OrchestratorConfig {
  provider: BaseLLMProvider;
  workflowName?: string;
  autoAdvance?: boolean;
  maxIterations?: number;
}

export interface OrchestratorEvents {
  'phase:change': (phase: ProjectPhase) => void;
  'step:start': (step: WorkflowStep) => void;
  'step:complete': (step: WorkflowStep, artifacts: Artifact[]) => void;
  'task:start': (task: Task) => void;
  'task:complete': (task: Task) => void;
  'agent:thinking': (agent: AgentRole) => void;
  'agent:response': (agent: AgentRole, content: string) => void;
  'workflow:complete': () => void;
  'error': (error: Error) => void;
}

export class Orchestrator extends EventEmitter {
  private provider: BaseLLMProvider;
  private agents: Map<AgentRole, BaseAgent> = new Map();
  private messageBus: MessageBus;
  private stateManager: StateManager;
  private workflowManager: WorkflowManager;
  private autoAdvance: boolean;
  private maxIterations: number;
  private isRunning: boolean = false;

  constructor(config: OrchestratorConfig) {
    super();
    this.provider = config.provider;
    this.messageBus = new MessageBus();
    this.stateManager = new StateManager();
    this.workflowManager = new WorkflowManager(config.workflowName);
    this.autoAdvance = config.autoAdvance ?? true;
    this.maxIterations = config.maxIterations ?? 50;

    this.initializeAgents();
    this.setupMessageHandling();
  }

  private initializeAgents(): void {
    const roles: AgentRole[] = ['planner', 'designer', 'frontend', 'backend', 'qa'];
    for (const role of roles) {
      const agent = createAgent(role, this.provider);
      this.agents.set(role, agent);
    }
  }

  private setupMessageHandling(): void {
    this.messageBus.subscribe('orchestrator', async (message) => {
      await this.handleAgentMessage(message);
    });
  }

  private async handleAgentMessage(message: AgentMessage): Promise<void> {
    if (message.artifacts && message.artifacts.length > 0) {
      for (const artifact of message.artifacts) {
        this.stateManager.addArtifact(artifact);
      }
    }

    if (message.type === 'handoff' && message.metadata?.nextAgent) {
      const nextAgent = message.metadata.nextAgent as AgentRole;
      await this.delegateToAgent(nextAgent, message.content, message.artifacts);
    }
  }

  getAgent(role: AgentRole): BaseAgent | undefined {
    return this.agents.get(role);
  }

  getState(): ReturnType<StateManager['getState']> {
    return this.stateManager.getState();
  }

  getProgress(): ReturnType<StateManager['getProgress']> {
    return this.stateManager.getProgress();
  }

  async start(requirements: string): Promise<void> {
    if (this.isRunning) {
      throw new Error('Orchestrator is already running');
    }

    this.isRunning = true;
    this.stateManager.setRequirements(requirements);

    try {
      const currentStep = this.workflowManager.getCurrentStep();
      if (currentStep) {
        this.stateManager.setPhase(currentStep.phase);
        this.emit('phase:change', currentStep.phase);
        await this.executeStep(currentStep, requirements);
      }

      if (this.autoAdvance) {
        await this.runWorkflow();
      }
    } catch (error) {
      this.emit('error', error instanceof Error ? error : new Error(String(error)));
      throw error;
    } finally {
      this.isRunning = false;
    }
  }

  private async runWorkflow(): Promise<void> {
    let iterations = 0;

    while (!this.workflowManager.isComplete() && iterations < this.maxIterations) {
      iterations++;

      const nextStep = this.workflowManager.advance();
      if (!nextStep) break;

      const currentPhase = this.stateManager.getState().phase;
      if (nextStep.phase !== currentPhase) {
        this.stateManager.setPhase(nextStep.phase);
        this.emit('phase:change', nextStep.phase);
      }

      const context = this.buildStepContext(nextStep);
      await this.executeStep(nextStep, context);
    }

    this.stateManager.setPhase('complete');
    this.emit('workflow:complete');
  }

  private buildStepContext(step: WorkflowStep): string {
    let context = `Current step: ${step.name}\n`;
    context += `Description: ${step.description}\n\n`;

    if (step.requiredArtifacts && step.requiredArtifacts.length > 0) {
      context += `Previous artifacts:\n`;
      const artifacts = this.stateManager.getArtifacts();
      for (const artifact of artifacts) {
        context += `\n### ${artifact.name} (${artifact.type})\n`;
        context += artifact.content.substring(0, 2000);
        if (artifact.content.length > 2000) {
          context += '\n... (truncated)';
        }
        context += '\n';
      }
    }

    context += `\nOriginal requirements:\n${this.stateManager.getState().requirements}`;

    return context;
  }

  private async executeStep(step: WorkflowStep, context: string): Promise<void> {
    this.emit('step:start', step);

    const agent = this.agents.get(step.agent);
    if (!agent) {
      throw new Error(`Agent not found: ${step.agent}`);
    }

    this.emit('agent:thinking', step.agent);

    const message: AgentMessage = {
      from: 'orchestrator',
      to: step.agent,
      type: 'task',
      content: context,
    };

    const output = await agent.process(message);

    this.emit('agent:response', step.agent, output.content);

    if (output.artifacts && output.artifacts.length > 0) {
      for (const artifact of output.artifacts) {
        this.stateManager.addArtifact(artifact);
      }
    }

    this.emit('step:complete', step, output.artifacts || []);

    if (output.nextAgent && !this.autoAdvance) {
      await this.delegateToAgent(output.nextAgent, output.content, output.artifacts);
    }
  }

  async delegateToAgent(
    role: AgentRole,
    content: string,
    artifacts?: Artifact[]
  ): Promise<string> {
    const agent = this.agents.get(role);
    if (!agent) {
      throw new Error(`Agent not found: ${role}`);
    }

    this.emit('agent:thinking', role);

    const message: AgentMessage = {
      from: 'orchestrator',
      to: role,
      type: 'task',
      content,
      artifacts,
    };

    const output = await agent.process(message);

    this.emit('agent:response', role, output.content);

    if (output.artifacts && output.artifacts.length > 0) {
      for (const artifact of output.artifacts) {
        this.stateManager.addArtifact(artifact);
      }
    }

    await this.messageBus.publish({
      from: role,
      to: 'orchestrator',
      type: 'response',
      content: output.content,
      artifacts: output.artifacts,
      metadata: output.nextAgent ? { nextAgent: output.nextAgent } : undefined,
    });

    return output.content;
  }

  async chat(role: AgentRole, message: string): Promise<string> {
    return this.delegateToAgent(role, message);
  }

  stop(): void {
    this.isRunning = false;
  }

  reset(): void {
    this.stop();
    this.stateManager = new StateManager();
    this.workflowManager.reset();
    this.messageBus.clearHistory();
    for (const agent of this.agents.values()) {
      agent.reset();
    }
  }

  exportState(): string {
    return JSON.stringify({
      state: this.stateManager.getState(),
      workflowProgress: this.workflowManager.getProgress(),
      messageHistory: this.messageBus.getHistory(),
    }, null, 2);
  }
}
