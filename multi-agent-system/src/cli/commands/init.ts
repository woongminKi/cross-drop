import { Command } from 'commander';
import inquirer from 'inquirer';
import chalk from 'chalk';
import { configManager } from '../../config/index.js';
import type { ProviderType } from '../../providers/types.js';

export const initCommand = new Command('init')
  .description('Initialize multi-agent system configuration')
  .option('-p, --provider <provider>', 'LLM provider (openai or anthropic)')
  .option('-m, --model <model>', 'Model to use')
  .option('-k, --api-key <key>', 'API key')
  .action(async (options) => {
    console.log(chalk.blue('\n🤖 Multi-Agent System Setup\n'));

    let provider: ProviderType = options.provider;
    let model: string = options.model;
    let apiKey: string = options.apiKey;

    if (!provider) {
      const providerAnswer = await inquirer.prompt([
        {
          type: 'list',
          name: 'provider',
          message: 'Select LLM provider:',
          choices: [
            { name: 'OpenAI (GPT-4)', value: 'openai' },
            { name: 'Anthropic (Claude)', value: 'anthropic' },
          ],
          default: configManager.get('provider'),
        },
      ]);
      provider = providerAnswer.provider;
    }

    if (!model) {
      const models =
        provider === 'openai'
          ? ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo']
          : ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022'];

      const modelAnswer = await inquirer.prompt([
        {
          type: 'list',
          name: 'model',
          message: 'Select model:',
          choices: models,
          default: models[0],
        },
      ]);
      model = modelAnswer.model;
    }

    const existingKey = configManager.getApiKey(provider);
    if (!apiKey && !existingKey) {
      const keyAnswer = await inquirer.prompt([
        {
          type: 'password',
          name: 'apiKey',
          message: `Enter your ${provider === 'openai' ? 'OpenAI' : 'Anthropic'} API key:`,
          mask: '*',
          validate: (input: string) => {
            if (!input || input.length < 10) {
              return 'Please enter a valid API key';
            }
            return true;
          },
        },
      ]);
      apiKey = keyAnswer.apiKey;
    }

    configManager.set('provider', provider);
    configManager.set('model', model);

    if (apiKey) {
      if (provider === 'openai') {
        configManager.set('openaiApiKey', apiKey);
      } else {
        configManager.set('anthropicApiKey', apiKey);
      }
    }

    const workflowAnswer = await inquirer.prompt([
      {
        type: 'list',
        name: 'workflow',
        message: 'Select default workflow:',
        choices: [
          { name: 'Standard (Full development cycle)', value: 'default' },
          { name: 'Quick Prototype (Rapid development)', value: 'quick' },
          { name: 'Frontend Only (UI focused)', value: 'frontend' },
        ],
        default: 'default',
      },
    ]);
    configManager.set('workflow', workflowAnswer.workflow);

    console.log(chalk.green('\n✅ Configuration saved successfully!\n'));
    console.log(chalk.gray(`Config file: ${configManager.getConfigPath()}`));
    console.log(chalk.gray(`Provider: ${provider}`));
    console.log(chalk.gray(`Model: ${model}`));
    console.log(chalk.gray(`Workflow: ${workflowAnswer.workflow}`));
    console.log(
      chalk.yellow('\n💡 You can now run: multi-agent run -r "your requirements"')
    );
  });
