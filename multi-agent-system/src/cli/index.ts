import { Command } from 'commander';
import { initCommand } from './commands/init.js';
import { runCommand } from './commands/run.js';
import { chatCommand } from './commands/chat.js';
import { configCommand } from './commands/config.js';

const program = new Command();

program
  .name('multi-agent')
  .description('Multi-Agent AI Development System')
  .version('1.0.0');

program.addCommand(initCommand);
program.addCommand(runCommand);
program.addCommand(chatCommand);
program.addCommand(configCommand);

program
  .command('agents')
  .description('List available agents')
  .action(() => {
    console.log('\nAvailable Agents:\n');
    console.log('  planner   - 📋 Requirements analysis, architecture design, task breakdown');
    console.log('  designer  - 🎨 UI/UX design, design systems, wireframes');
    console.log('  frontend  - ⚛️  React/TypeScript UI implementation');
    console.log('  backend   - 🔧 API design, database schema, business logic');
    console.log('  qa        - 🧪 Code review, testing, security analysis');
    console.log('');
  });

program
  .command('workflows')
  .description('List available workflows')
  .action(() => {
    console.log('\nAvailable Workflows:\n');
    console.log('  default   - Standard full development cycle');
    console.log('              Planning → Design → Development → Testing → Review');
    console.log('');
    console.log('  quick     - Rapid prototyping workflow');
    console.log('              Quick Planning → UI Prototype → API Skeleton');
    console.log('');
    console.log('  frontend  - Frontend-only projects');
    console.log('              Requirements → UI Design → Implementation → Testing');
    console.log('');
  });

export { program };
