import { Command } from 'commander';
import chalk from 'chalk';
import { configManager } from '../../config/index.js';

export const configCommand = new Command('config')
  .description('Manage configuration')
  .addCommand(
    new Command('show')
      .description('Show current configuration')
      .action(() => {
        const config = configManager.getAll();

        console.log(chalk.blue('\n📋 Current Configuration\n'));
        console.log(chalk.gray(`Config file: ${configManager.getConfigPath()}\n`));

        console.log(`Provider:    ${chalk.white(config.provider)}`);
        console.log(`Model:       ${chalk.white(config.model)}`);
        console.log(`Workflow:    ${chalk.white(config.workflow)}`);
        console.log(`Temperature: ${chalk.white(config.temperature)}`);
        console.log(`Max Tokens:  ${chalk.white(config.maxTokens)}`);
        console.log('');

        const hasOpenAI = !!config.openaiApiKey || !!process.env.OPENAI_API_KEY;
        const hasAnthropic = !!config.anthropicApiKey || !!process.env.ANTHROPIC_API_KEY;

        console.log(chalk.blue('API Keys:'));
        console.log(`  OpenAI:    ${hasOpenAI ? chalk.green('✓ Configured') : chalk.red('✗ Not set')}`);
        console.log(`  Anthropic: ${hasAnthropic ? chalk.green('✓ Configured') : chalk.red('✗ Not set')}`);
        console.log('');
      })
  )
  .addCommand(
    new Command('set')
      .description('Set a configuration value')
      .argument('<key>', 'Configuration key')
      .argument('<value>', 'Configuration value')
      .action((key: string, value: string) => {
        const validKeys = ['provider', 'model', 'workflow', 'temperature', 'maxTokens', 'openaiApiKey', 'anthropicApiKey'];

        if (!validKeys.includes(key)) {
          console.log(chalk.red(`❌ Invalid key: ${key}`));
          console.log(chalk.gray(`Valid keys: ${validKeys.join(', ')}`));
          process.exit(1);
        }

        let parsedValue: string | number = value;
        if (key === 'temperature') {
          parsedValue = parseFloat(value);
          if (isNaN(parsedValue) || parsedValue < 0 || parsedValue > 2) {
            console.log(chalk.red('❌ Temperature must be a number between 0 and 2'));
            process.exit(1);
          }
        } else if (key === 'maxTokens') {
          parsedValue = parseInt(value, 10);
          if (isNaN(parsedValue) || parsedValue < 1) {
            console.log(chalk.red('❌ maxTokens must be a positive integer'));
            process.exit(1);
          }
        } else if (key === 'provider') {
          if (value !== 'openai' && value !== 'anthropic') {
            console.log(chalk.red('❌ Provider must be "openai" or "anthropic"'));
            process.exit(1);
          }
        } else if (key === 'workflow') {
          if (!['default', 'quick', 'frontend'].includes(value)) {
            console.log(chalk.red('❌ Workflow must be "default", "quick", or "frontend"'));
            process.exit(1);
          }
        }

        configManager.set(key as keyof ReturnType<typeof configManager.getAll>, parsedValue as never);
        console.log(chalk.green(`✓ Set ${key} = ${key.includes('ApiKey') ? '***' : value}`));
      })
  )
  .addCommand(
    new Command('reset')
      .description('Reset configuration to defaults')
      .action(() => {
        configManager.reset();
        console.log(chalk.green('✓ Configuration reset to defaults'));
      })
  )
  .addCommand(
    new Command('path')
      .description('Show configuration file path')
      .action(() => {
        console.log(configManager.getConfigPath());
      })
  );
