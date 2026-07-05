import { z } from 'zod';
import type { BaseLLMProvider } from '../providers/base.js';
import { BaseAgent } from './base.js';
import type { AgentConfig } from './types.js';
import { QA_PROMPT } from '../prompts/index.js';

export class QAAgent extends BaseAgent {
  constructor(provider: BaseLLMProvider, customPrompt?: string) {
    const config: AgentConfig = {
      role: 'qa',
      name: 'QA Engineer',
      description:
        'Reviews code, writes tests, performs security analysis, and ensures quality standards',
      systemPrompt: customPrompt || QA_PROMPT,
      temperature: 0.3,
    };
    super(provider, config);
  }

  protected registerTools(): void {
    this.registerTool({
      tool: {
        name: 'review_code',
        description: 'Perform a code review',
        parameters: z.object({
          code: z.string().describe('The code to review'),
          language: z.string().describe('Programming language'),
          focus: z
            .array(z.enum(['security', 'performance', 'readability', 'best-practices', 'bugs']))
            .default(['security', 'bugs', 'best-practices']),
        }),
      },
      definition: this.createToolDefinition(
        'review_code',
        'Perform a code review',
        z.object({
          code: z.string().describe('The code to review'),
          language: z.string().describe('Programming language'),
          focus: z
            .array(z.enum(['security', 'performance', 'readability', 'best-practices', 'bugs']))
            .default(['security', 'bugs', 'best-practices']),
        })
      ),
      execute: async (args) => {
        return this.formatReviewRequest(args as Parameters<typeof this.formatReviewRequest>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_test',
        description: 'Create test cases for code',
        parameters: z.object({
          targetName: z.string().describe('Name of function/component to test'),
          targetType: z.enum(['function', 'component', 'api', 'integration']),
          framework: z.enum(['vitest', 'jest', 'playwright', 'cypress']).default('vitest'),
          testCases: z.array(
            z.object({
              name: z.string(),
              description: z.string(),
              type: z.enum(['unit', 'integration', 'e2e']),
            })
          ),
        }),
      },
      definition: this.createToolDefinition(
        'create_test',
        'Create test cases for code',
        z.object({
          targetName: z.string().describe('Name of function/component to test'),
          targetType: z.enum(['function', 'component', 'api', 'integration']),
          framework: z.enum(['vitest', 'jest', 'playwright', 'cypress']).default('vitest'),
          testCases: z.array(
            z.object({
              name: z.string(),
              description: z.string(),
              type: z.enum(['unit', 'integration', 'e2e']),
            })
          ),
        })
      ),
      execute: async (args) => {
        return this.generateTestFile(args as Parameters<typeof this.generateTestFile>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'security_scan',
        description: 'Perform security analysis on code',
        parameters: z.object({
          code: z.string().describe('Code to analyze'),
          type: z.enum(['frontend', 'backend', 'api', 'database']),
          checks: z
            .array(
              z.enum([
                'xss',
                'sql-injection',
                'csrf',
                'auth',
                'secrets',
                'dependencies',
                'input-validation',
              ])
            )
            .default(['xss', 'sql-injection', 'auth', 'input-validation']),
        }),
      },
      definition: this.createToolDefinition(
        'security_scan',
        'Perform security analysis on code',
        z.object({
          code: z.string().describe('Code to analyze'),
          type: z.enum(['frontend', 'backend', 'api', 'database']),
          checks: z
            .array(
              z.enum([
                'xss',
                'sql-injection',
                'csrf',
                'auth',
                'secrets',
                'dependencies',
                'input-validation',
              ])
            )
            .default(['xss', 'sql-injection', 'auth', 'input-validation']),
        })
      ),
      execute: async (args) => {
        return this.formatSecurityScanRequest(args as Parameters<typeof this.formatSecurityScanRequest>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_checklist',
        description: 'Create a QA checklist',
        parameters: z.object({
          feature: z.string().describe('Feature being tested'),
          categories: z.array(
            z.object({
              name: z.string(),
              items: z.array(
                z.object({
                  description: z.string(),
                  priority: z.enum(['critical', 'high', 'medium', 'low']),
                })
              ),
            })
          ),
        }),
      },
      definition: this.createToolDefinition(
        'create_checklist',
        'Create a QA checklist',
        z.object({
          feature: z.string().describe('Feature being tested'),
          categories: z.array(
            z.object({
              name: z.string(),
              items: z.array(
                z.object({
                  description: z.string(),
                  priority: z.enum(['critical', 'high', 'medium', 'low']),
                })
              ),
            })
          ),
        })
      ),
      execute: async (args) => {
        return this.formatChecklist(args as Parameters<typeof this.formatChecklist>[0]);
      },
    });
  }

  private formatReviewRequest(spec: {
    code: string;
    language: string;
    focus: string[];
  }): string {
    let output = `# Code Review Request\n\n`;
    output += `**Language:** ${spec.language}\n`;
    output += `**Focus Areas:** ${spec.focus.join(', ')}\n\n`;
    output += `## Code to Review\n\`\`\`${spec.language}\n${spec.code}\n\`\`\`\n\n`;
    output += `## Review Checklist\n`;
    spec.focus.forEach((area) => {
      output += `\n### ${area.charAt(0).toUpperCase() + area.slice(1)}\n`;
      output += `- [ ] Checked for ${area} issues\n`;
    });
    return output;
  }

  private generateTestFile(spec: {
    targetName: string;
    targetType: string;
    framework: string;
    testCases: Array<{
      name: string;
      description: string;
      type: string;
    }>;
  }): string {
    let code = '';

    switch (spec.framework) {
      case 'vitest':
      case 'jest':
        code = this.generateVitestTests(spec);
        break;
      case 'playwright':
        code = this.generatePlaywrightTests(spec);
        break;
      case 'cypress':
        code = this.generateCypressTests(spec);
        break;
    }

    return code;
  }

  private generateVitestTests(spec: {
    targetName: string;
    targetType: string;
    testCases: Array<{ name: string; description: string; type: string }>;
  }): string {
    let code = `import { describe, it, expect, beforeEach, afterEach } from 'vitest';\n`;

    if (spec.targetType === 'component') {
      code += `import { render, screen } from '@testing-library/react';\n`;
      code += `import { ${spec.targetName} } from './${spec.targetName}';\n\n`;
    } else {
      code += `import { ${spec.targetName} } from './${spec.targetName}';\n\n`;
    }

    code += `describe('${spec.targetName}', () => {\n`;
    code += `  beforeEach(() => {\n`;
    code += `    // Setup before each test\n`;
    code += `  });\n\n`;

    code += `  afterEach(() => {\n`;
    code += `    // Cleanup after each test\n`;
    code += `  });\n\n`;

    spec.testCases.forEach((tc) => {
      code += `  it('${tc.name}', ${tc.type === 'integration' ? 'async ' : ''}() => {\n`;
      code += `    // ${tc.description}\n`;
      if (spec.targetType === 'component') {
        code += `    render(<${spec.targetName} />);\n`;
        code += `    // Add assertions\n`;
        code += `    expect(screen.getByRole('button')).toBeDefined();\n`;
      } else {
        code += `    const result = ${tc.type === 'integration' ? 'await ' : ''}${spec.targetName}();\n`;
        code += `    expect(result).toBeDefined();\n`;
      }
      code += `  });\n\n`;
    });

    code += `});\n`;
    return `\`\`\`typescript\n${code}\`\`\``;
  }

  private generatePlaywrightTests(spec: {
    targetName: string;
    testCases: Array<{ name: string; description: string }>;
  }): string {
    let code = `import { test, expect } from '@playwright/test';\n\n`;

    code += `test.describe('${spec.targetName}', () => {\n`;
    code += `  test.beforeEach(async ({ page }) => {\n`;
    code += `    await page.goto('/');\n`;
    code += `  });\n\n`;

    spec.testCases.forEach((tc) => {
      code += `  test('${tc.name}', async ({ page }) => {\n`;
      code += `    // ${tc.description}\n`;
      code += `    await expect(page.locator('body')).toBeVisible();\n`;
      code += `  });\n\n`;
    });

    code += `});\n`;
    return `\`\`\`typescript\n${code}\`\`\``;
  }

  private generateCypressTests(spec: {
    targetName: string;
    testCases: Array<{ name: string; description: string }>;
  }): string {
    let code = `describe('${spec.targetName}', () => {\n`;
    code += `  beforeEach(() => {\n`;
    code += `    cy.visit('/');\n`;
    code += `  });\n\n`;

    spec.testCases.forEach((tc) => {
      code += `  it('${tc.name}', () => {\n`;
      code += `    // ${tc.description}\n`;
      code += `    cy.get('body').should('be.visible');\n`;
      code += `  });\n\n`;
    });

    code += `});\n`;
    return `\`\`\`typescript\n${code}\`\`\``;
  }

  private formatSecurityScanRequest(spec: {
    code: string;
    type: string;
    checks: string[];
  }): string {
    let output = `# Security Scan Request\n\n`;
    output += `**Type:** ${spec.type}\n`;
    output += `**Security Checks:** ${spec.checks.join(', ')}\n\n`;
    output += `## Code to Analyze\n\`\`\`\n${spec.code}\n\`\`\`\n\n`;
    output += `## Security Checklist\n`;
    spec.checks.forEach((check) => {
      output += `\n### ${check.toUpperCase()}\n`;
      output += this.getSecurityCheckDescription(check);
    });
    return output;
  }

  private getSecurityCheckDescription(check: string): string {
    const descriptions: Record<string, string> = {
      xss: '- [ ] User input is properly sanitized\n- [ ] Output is encoded for the appropriate context\n- [ ] Content Security Policy is implemented\n',
      'sql-injection':
        '- [ ] Parameterized queries are used\n- [ ] No string concatenation in queries\n- [ ] Input validation is performed\n',
      csrf: '- [ ] CSRF tokens are implemented\n- [ ] Same-site cookie attribute is set\n- [ ] Origin header validation\n',
      auth: '- [ ] Authentication is properly implemented\n- [ ] Session management is secure\n- [ ] Password policies are enforced\n',
      secrets:
        '- [ ] No hardcoded secrets\n- [ ] Environment variables are used\n- [ ] Secrets are not logged\n',
      dependencies:
        '- [ ] Dependencies are up to date\n- [ ] No known vulnerabilities\n- [ ] Lock files are used\n',
      'input-validation':
        '- [ ] All inputs are validated\n- [ ] Type checking is performed\n- [ ] Length limits are enforced\n',
    };
    return descriptions[check] || '- [ ] Custom check\n';
  }

  private formatChecklist(spec: {
    feature: string;
    categories: Array<{
      name: string;
      items: Array<{ description: string; priority: string }>;
    }>;
  }): string {
    let output = `# QA Checklist: ${spec.feature}\n\n`;

    spec.categories.forEach((category) => {
      output += `## ${category.name}\n`;
      category.items.forEach((item) => {
        const priorityIcon =
          item.priority === 'critical'
            ? '[CRITICAL]'
            : item.priority === 'high'
              ? '[HIGH]'
              : item.priority === 'medium'
                ? '[MEDIUM]'
                : '[LOW]';
        output += `- [ ] ${priorityIcon} ${item.description}\n`;
      });
      output += '\n';
    });

    return output;
  }
}
