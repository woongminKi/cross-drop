import { z } from 'zod';
import type { BaseLLMProvider } from '../providers/base.js';
import { BaseAgent } from './base.js';
import type { AgentConfig } from './types.js';
import { FRONTEND_PROMPT } from '../prompts/index.js';

export class FrontendAgent extends BaseAgent {
  constructor(provider: BaseLLMProvider, customPrompt?: string) {
    const config: AgentConfig = {
      role: 'frontend',
      name: 'Frontend Developer',
      description:
        'Implements React/TypeScript UI components, handles state management, and creates responsive layouts',
      systemPrompt: customPrompt || FRONTEND_PROMPT,
      temperature: 0.5,
    };
    super(provider, config);
  }

  protected registerTools(): void {
    this.registerTool({
      tool: {
        name: 'create_component',
        description: 'Create a React component',
        parameters: z.object({
          name: z.string().describe('Component name in PascalCase'),
          type: z.enum(['functional', 'page', 'layout']).describe('Component type'),
          props: z
            .array(
              z.object({
                name: z.string(),
                type: z.string(),
                required: z.boolean(),
              })
            )
            .optional(),
          hooks: z.array(z.string()).optional().describe('React hooks to use'),
          styling: z
            .enum(['tailwind', 'css-modules', 'styled-components'])
            .default('tailwind'),
          children: z.boolean().optional().describe('Whether component accepts children'),
        }),
      },
      definition: this.createToolDefinition(
        'create_component',
        'Create a React component',
        z.object({
          name: z.string().describe('Component name in PascalCase'),
          type: z.enum(['functional', 'page', 'layout']).describe('Component type'),
          props: z
            .array(
              z.object({
                name: z.string(),
                type: z.string(),
                required: z.boolean(),
              })
            )
            .optional(),
          hooks: z.array(z.string()).optional().describe('React hooks to use'),
          styling: z
            .enum(['tailwind', 'css-modules', 'styled-components'])
            .default('tailwind'),
          children: z.boolean().optional().describe('Whether component accepts children'),
        })
      ),
      execute: async (args) => {
        return this.generateComponent(args as Parameters<typeof this.generateComponent>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_hook',
        description: 'Create a custom React hook',
        parameters: z.object({
          name: z.string().describe('Hook name starting with "use"'),
          description: z.string().describe('What the hook does'),
          parameters: z
            .array(
              z.object({
                name: z.string(),
                type: z.string(),
              })
            )
            .optional(),
          returnType: z.string().describe('Return type of the hook'),
          dependencies: z.array(z.string()).optional().describe('Other hooks used'),
        }),
      },
      definition: this.createToolDefinition(
        'create_hook',
        'Create a custom React hook',
        z.object({
          name: z.string().describe('Hook name starting with "use"'),
          description: z.string().describe('What the hook does'),
          parameters: z
            .array(
              z.object({
                name: z.string(),
                type: z.string(),
              })
            )
            .optional(),
          returnType: z.string().describe('Return type of the hook'),
          dependencies: z.array(z.string()).optional().describe('Other hooks used'),
        })
      ),
      execute: async (args) => {
        return this.generateHook(args as Parameters<typeof this.generateHook>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_store',
        description: 'Create a state store (Zustand)',
        parameters: z.object({
          name: z.string().describe('Store name'),
          state: z.array(
            z.object({
              name: z.string(),
              type: z.string(),
              initial: z.string(),
            })
          ),
          actions: z.array(
            z.object({
              name: z.string(),
              description: z.string(),
            })
          ),
        }),
      },
      definition: this.createToolDefinition(
        'create_store',
        'Create a state store (Zustand)',
        z.object({
          name: z.string().describe('Store name'),
          state: z.array(
            z.object({
              name: z.string(),
              type: z.string(),
              initial: z.string(),
            })
          ),
          actions: z.array(
            z.object({
              name: z.string(),
              description: z.string(),
            })
          ),
        })
      ),
      execute: async (args) => {
        return this.generateStore(args as Parameters<typeof this.generateStore>[0]);
      },
    });
  }

  private generateComponent(spec: {
    name: string;
    type: string;
    props?: Array<{ name: string; type: string; required: boolean }>;
    hooks?: string[];
    styling?: string;
    children?: boolean;
  }): string {
    const propsInterface = spec.props
      ? `interface ${spec.name}Props {\n${spec.props
          .map((p) => `  ${p.name}${p.required ? '' : '?'}: ${p.type};`)
          .join('\n')}${spec.children ? '\n  children?: React.ReactNode;' : ''}\n}`
      : spec.children
        ? `interface ${spec.name}Props {\n  children?: React.ReactNode;\n}`
        : '';

    const propsParam =
      spec.props || spec.children
        ? `{ ${[...(spec.props?.map((p) => p.name) || []), ...(spec.children ? ['children'] : [])].join(', ')} }: ${spec.name}Props`
        : '';

    const hooksImports = spec.hooks
      ? `import { ${spec.hooks.join(', ')} } from 'react';`
      : '';

    let code = `${hooksImports ? hooksImports + '\n\n' : ''}`;
    code += propsInterface ? propsInterface + '\n\n' : '';
    code += `export function ${spec.name}(${propsParam}) {\n`;

    if (spec.hooks?.includes('useState')) {
      code += `  const [state, setState] = useState();\n`;
    }
    if (spec.hooks?.includes('useEffect')) {
      code += `  \n  useEffect(() => {\n    // Effect logic\n  }, []);\n`;
    }

    code += `\n  return (\n`;
    code += `    <div className="${spec.styling === 'tailwind' ? 'p-4' : ''}">\n`;
    code += spec.children ? `      {children}\n` : `      {/* ${spec.name} content */}\n`;
    code += `    </div>\n`;
    code += `  );\n`;
    code += `}\n`;

    return `\`\`\`tsx\n${code}\`\`\``;
  }

  private generateHook(spec: {
    name: string;
    description: string;
    parameters?: Array<{ name: string; type: string }>;
    returnType: string;
    dependencies?: string[];
  }): string {
    const params = spec.parameters
      ? spec.parameters.map((p) => `${p.name}: ${p.type}`).join(', ')
      : '';

    const imports = spec.dependencies
      ? `import { ${spec.dependencies.join(', ')} } from 'react';`
      : "import { useState, useEffect } from 'react';";

    let code = `${imports}\n\n`;
    code += `/**\n * ${spec.description}\n */\n`;
    code += `export function ${spec.name}(${params}): ${spec.returnType} {\n`;
    code += `  // Hook implementation\n`;
    code += `  const [data, setData] = useState<${spec.returnType} | null>(null);\n`;
    code += `\n  useEffect(() => {\n`;
    code += `    // Effect logic\n`;
    code += `  }, []);\n`;
    code += `\n  return data as ${spec.returnType};\n`;
    code += `}\n`;

    return `\`\`\`tsx\n${code}\`\`\``;
  }

  private generateStore(spec: {
    name: string;
    state: Array<{ name: string; type: string; initial: string }>;
    actions: Array<{ name: string; description: string }>;
  }): string {
    const stateType = spec.state
      .map((s) => `  ${s.name}: ${s.type};`)
      .join('\n');

    const actionTypes = spec.actions
      .map((a) => `  ${a.name}: () => void;`)
      .join('\n');

    const initialState = spec.state
      .map((s) => `  ${s.name}: ${s.initial},`)
      .join('\n');

    const actionImplementations = spec.actions
      .map(
        (a) =>
          `  ${a.name}: () => {\n    // ${a.description}\n    set((state) => ({ ...state }));\n  },`
      )
      .join('\n');

    let code = `import { create } from 'zustand';\n\n`;
    code += `interface ${spec.name}State {\n${stateType}\n${actionTypes}\n}\n\n`;
    code += `export const use${spec.name} = create<${spec.name}State>((set) => ({\n`;
    code += `${initialState}\n${actionImplementations}\n`;
    code += `}));\n`;

    return `\`\`\`tsx\n${code}\`\`\``;
  }
}
