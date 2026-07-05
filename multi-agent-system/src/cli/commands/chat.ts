import { Command } from 'commander';
import chalk from 'chalk';
import ora from 'ora';
import inquirer from 'inquirer';
import { configManager } from '../../config/index.js';
import { createProvider } from '../../providers/index.js';
import { createAgent, AGENT_ROLES, type AgentRole } from '../../agents/index.js';

export const chatCommand = new Command('chat')
  .description('Chat interactively with an agent')
  .option('-a, --agent <agent>', 'Agent to chat with (planner, designer, frontend, backend, qa)')
  .option('-p, --provider <provider>', 'LLM provider override')
  .option('-m, --model <model>', 'Model override')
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

    let agentRole: AgentRole = options.agent;

    if (!agentRole) {
      const answer = await inquirer.prompt([
        {
          type: 'list',
          name: 'agent',
          message: 'Select an agent to chat with:',
          choices: [
            { name: '📋 Planner - Requirements & Architecture', value: 'planner' },
            { name: '🎨 Designer - UI/UX Design', value: 'designer' },
            { name: '⚛️  Frontend - React/TypeScript', value: 'frontend' },
            { name: '🔧 Backend - APIs & Database', value: 'backend' },
            { name: '🧪 QA - Testing & Review', value: 'qa' },
          ],
        },
      ]);
      agentRole = answer.agent;
    }

    if (!AGENT_ROLES.includes(agentRole)) {
      console.log(
        chalk.red(`❌ Invalid agent: ${agentRole}. Valid options: ${AGENT_ROLES.join(', ')}`)
      );
      process.exit(1);
    }

    const provider = createProvider(providerType, {
      apiKey,
      model,
    });

    const agent = createAgent(agentRole, provider);

    console.log(chalk.blue(`\n🤖 Chatting with ${agent.name}\n`));
    console.log(chalk.gray('Type "exit" or "quit" to end the conversation'));
    console.log(chalk.gray('Type "clear" to reset the conversation'));
    console.log(chalk.gray('Type "switch" to change agents\n'));

    const chat = async (): Promise<void> => {
      while (true) {
        const { message } = await inquirer.prompt([
          {
            type: 'input',
            name: 'message',
            message: chalk.green('You:'),
            validate: (input: string) => {
              if (!input.trim()) return 'Please enter a message';
              return true;
            },
          },
        ]);

        const trimmedMessage = message.trim().toLowerCase();

        if (trimmedMessage === 'exit' || trimmedMessage === 'quit') {
          console.log(chalk.yellow('\n👋 Goodbye!\n'));
          break;
        }

        if (trimmedMessage === 'clear') {
          agent.reset();
          console.log(chalk.gray('\n🔄 Conversation cleared\n'));
          continue;
        }

        if (trimmedMessage === 'switch') {
          const answer = await inquirer.prompt([
            {
              type: 'list',
              name: 'agent',
              message: 'Select an agent:',
              choices: AGENT_ROLES.map((role) => ({
                name: role.charAt(0).toUpperCase() + role.slice(1),
                value: role,
              })),
            },
          ]);

          const newAgent = createAgent(answer.agent, provider);
          console.log(chalk.blue(`\n🔄 Switched to ${newAgent.name}\n`));
          await runChatWithAgent(newAgent);
          return;
        }

        const spinner = ora('Thinking...').start();

        try {
          const response = await agent.process({
            from: 'user',
            to: agentRole,
            type: 'task',
            content: message,
          });

          spinner.stop();
          console.log(chalk.blue(`\n${agent.name}:`));
          console.log(response.content);

          if (response.artifacts && response.artifacts.length > 0) {
            console.log(chalk.gray(`\n📦 Generated ${response.artifacts.length} artifact(s)`));
          }

          console.log('');
        } catch (error) {
          spinner.fail(
            chalk.red(`Error: ${error instanceof Error ? error.message : String(error)}`)
          );
        }
      }
    };

    const runChatWithAgent = async (currentAgent: typeof agent): Promise<void> => {
      while (true) {
        const { message } = await inquirer.prompt([
          {
            type: 'input',
            name: 'message',
            message: chalk.green('You:'),
          },
        ]);

        const trimmedMessage = message.trim().toLowerCase();

        if (trimmedMessage === 'exit' || trimmedMessage === 'quit') {
          console.log(chalk.yellow('\n👋 Goodbye!\n'));
          break;
        }

        if (trimmedMessage === 'clear') {
          currentAgent.reset();
          console.log(chalk.gray('\n🔄 Conversation cleared\n'));
          continue;
        }

        const spinner = ora('Thinking...').start();

        try {
          const response = await currentAgent.process({
            from: 'user',
            to: currentAgent.role,
            type: 'task',
            content: message,
          });

          spinner.stop();
          console.log(chalk.blue(`\n${currentAgent.name}:`));
          console.log(response.content);
          console.log('');
        } catch (error) {
          spinner.fail(
            chalk.red(`Error: ${error instanceof Error ? error.message : String(error)}`)
          );
        }
      }
    };

    await chat();
  });
