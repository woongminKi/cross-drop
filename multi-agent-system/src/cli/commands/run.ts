import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import { configManager } from '../../config/index.js';
import { createProvider } from '../../providers/index.js';
import { Orchestrator } from '../../orchestrator/index.js';
import type { AgentRole, Artifact } from '../../agents/types.js';
import type { ProjectPhase } from '../../orchestrator/state.js';
import type { WorkflowStep } from '../../orchestrator/workflow.js';

export const runCommand = new Command('run')
  .description('Run multi-agent workflow with given requirements')
  .requiredOption('-r, --requirements <text>', 'Project requirements')
  .option('-w, --workflow <name>', 'Workflow to use (default, quick, frontend)')
  .option('-p, --provider <provider>', 'LLM provider override')
  .option('-m, --model <model>', 'Model override')
  .option('--no-auto-advance', 'Disable automatic workflow advancement')
  .action(async (options) => {
    if (!configManager.isConfigured()) {
      console.log(
        chalk.red('❌ Not configured. Please run: multi-agent init')
      );
      process.exit(1);
    }

    const providerType = options.provider || configManager.get('provider');
    const model = options.model || configManager.get('model');
    const apiKey = configManager.getApiKey(providerType);

    if (!apiKey) {
      console.log(
        chalk.red(`❌ No API key found for ${providerType}. Please run: multi-agent init`)
      );
      process.exit(1);
    }

    const provider = createProvider(providerType, {
      apiKey,
      model,
    });

    const orchestrator = new Orchestrator({
      provider,
      workflowName: options.workflow || configManager.get('workflow'),
      autoAdvance: options.autoAdvance !== false,
    });

    console.log(chalk.blue('\n🚀 Starting Multi-Agent Development System\n'));
    console.log(chalk.gray(`Provider: ${providerType}`));
    console.log(chalk.gray(`Model: ${model}`));
    console.log(chalk.gray(`Workflow: ${options.workflow || configManager.get('workflow')}`));
    console.log(chalk.gray(`Requirements: ${options.requirements}\n`));

    const spinner = ora();
    let currentPhase: ProjectPhase | null = null;

    orchestrator.on('phase:change', (phase: ProjectPhase) => {
      if (currentPhase !== phase) {
        currentPhase = phase;
        console.log(chalk.cyan(`\n📍 Phase: ${phase.toUpperCase()}\n`));
      }
    });

    orchestrator.on('step:start', (step: WorkflowStep) => {
      spinner.start(chalk.yellow(`${step.name} (${step.agent})`));
    });

    orchestrator.on('agent:thinking', (agent: AgentRole) => {
      spinner.text = chalk.yellow(`${agent} is thinking...`);
    });

    orchestrator.on('step:complete', (step: WorkflowStep, artifacts: Artifact[]) => {
      spinner.succeed(chalk.green(`${step.name} completed`));
      if (artifacts.length > 0) {
        console.log(chalk.gray(`   Generated ${artifacts.length} artifact(s)`));
      }
    });

    orchestrator.on('workflow:complete', () => {
      console.log(chalk.green('\n✅ Workflow completed successfully!\n'));
      const progress = orchestrator.getProgress();
      console.log(chalk.gray(`Tasks: ${progress.completed}/${progress.total} completed`));
    });

    orchestrator.on('error', (error: Error) => {
      spinner.fail(chalk.red(`Error: ${error.message}`));
    });

    try {
      await orchestrator.start(options.requirements);

      const state = orchestrator.getState();
      const artifacts = state.artifacts;

      if (artifacts.length > 0) {
        console.log(chalk.blue('\n📦 Generated Artifacts:\n'));
        for (const artifact of artifacts) {
          console.log(chalk.white(`  • ${artifact.name} (${artifact.type})`));
          if (artifact.language) {
            console.log(chalk.gray(`    Language: ${artifact.language}`));
          }
        }
      }

      console.log(chalk.yellow('\n💡 Run "multi-agent chat" to continue working with agents'));
    } catch (error) {
      spinner.fail(
        chalk.red(`Failed: ${error instanceof Error ? error.message : String(error)}`)
      );
      process.exit(1);
    }
  });
