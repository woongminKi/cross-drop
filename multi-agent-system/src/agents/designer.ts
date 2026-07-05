import { z } from 'zod';
import type { BaseLLMProvider } from '../providers/base.js';
import { BaseAgent } from './base.js';
import type { AgentConfig } from './types.js';
import { DESIGNER_PROMPT } from '../prompts/index.js';

export class DesignerAgent extends BaseAgent {
  constructor(provider: BaseLLMProvider, customPrompt?: string) {
    const config: AgentConfig = {
      role: 'designer',
      name: 'Designer',
      description:
        'Creates UI/UX designs, design systems, wireframes, and component specifications',
      systemPrompt: customPrompt || DESIGNER_PROMPT,
      temperature: 0.8,
    };
    super(provider, config);
  }

  protected registerTools(): void {
    this.registerTool({
      tool: {
        name: 'create_design_system',
        description: 'Create a design system with colors, typography, and spacing',
        parameters: z.object({
          name: z.string().describe('Name of the design system'),
          colors: z.object({
            primary: z.string(),
            secondary: z.string(),
            accent: z.string(),
            background: z.string(),
            text: z.string(),
            error: z.string(),
            success: z.string(),
            warning: z.string(),
          }),
          typography: z.object({
            fontFamily: z.string(),
            headings: z.object({
              h1: z.string(),
              h2: z.string(),
              h3: z.string(),
            }),
            body: z.string(),
            small: z.string(),
          }),
          spacing: z.object({
            xs: z.string(),
            sm: z.string(),
            md: z.string(),
            lg: z.string(),
            xl: z.string(),
          }),
          borderRadius: z.object({
            sm: z.string(),
            md: z.string(),
            lg: z.string(),
            full: z.string(),
          }),
        }),
      },
      definition: this.createToolDefinition(
        'create_design_system',
        'Create a design system with colors, typography, and spacing',
        z.object({
          name: z.string().describe('Name of the design system'),
          colors: z.object({
            primary: z.string(),
            secondary: z.string(),
            accent: z.string(),
            background: z.string(),
            text: z.string(),
            error: z.string(),
            success: z.string(),
            warning: z.string(),
          }),
          typography: z.object({
            fontFamily: z.string(),
            headings: z.object({
              h1: z.string(),
              h2: z.string(),
              h3: z.string(),
            }),
            body: z.string(),
            small: z.string(),
          }),
          spacing: z.object({
            xs: z.string(),
            sm: z.string(),
            md: z.string(),
            lg: z.string(),
            xl: z.string(),
          }),
          borderRadius: z.object({
            sm: z.string(),
            md: z.string(),
            lg: z.string(),
            full: z.string(),
          }),
        })
      ),
      execute: async (args) => {
        return this.formatDesignSystem(args as Parameters<typeof this.formatDesignSystem>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_component_spec',
        description: 'Create a UI component specification',
        parameters: z.object({
          name: z.string().describe('Component name'),
          description: z.string().describe('What the component does'),
          props: z.array(
            z.object({
              name: z.string(),
              type: z.string(),
              required: z.boolean(),
              description: z.string(),
              defaultValue: z.string().optional(),
            })
          ),
          variants: z.array(z.string()).optional(),
          states: z.array(z.string()).optional(),
          accessibility: z.array(z.string()).optional(),
        }),
      },
      definition: this.createToolDefinition(
        'create_component_spec',
        'Create a UI component specification',
        z.object({
          name: z.string().describe('Component name'),
          description: z.string().describe('What the component does'),
          props: z.array(
            z.object({
              name: z.string(),
              type: z.string(),
              required: z.boolean(),
              description: z.string(),
              defaultValue: z.string().optional(),
            })
          ),
          variants: z.array(z.string()).optional(),
          states: z.array(z.string()).optional(),
          accessibility: z.array(z.string()).optional(),
        })
      ),
      execute: async (args) => {
        return this.formatComponentSpec(args as Parameters<typeof this.formatComponentSpec>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_wireframe',
        description: 'Create a text-based wireframe description',
        parameters: z.object({
          screenName: z.string().describe('Name of the screen/page'),
          layout: z.string().describe('Description of the overall layout'),
          sections: z.array(
            z.object({
              name: z.string(),
              position: z.string(),
              content: z.array(z.string()),
            })
          ),
          interactions: z.array(z.string()).optional(),
          responsive: z
            .object({
              mobile: z.string().optional(),
              tablet: z.string().optional(),
              desktop: z.string().optional(),
            })
            .optional(),
        }),
      },
      definition: this.createToolDefinition(
        'create_wireframe',
        'Create a text-based wireframe description',
        z.object({
          screenName: z.string().describe('Name of the screen/page'),
          layout: z.string().describe('Description of the overall layout'),
          sections: z.array(
            z.object({
              name: z.string(),
              position: z.string(),
              content: z.array(z.string()),
            })
          ),
          interactions: z.array(z.string()).optional(),
          responsive: z
            .object({
              mobile: z.string().optional(),
              tablet: z.string().optional(),
              desktop: z.string().optional(),
            })
            .optional(),
        })
      ),
      execute: async (args) => {
        return this.formatWireframe(args as Parameters<typeof this.formatWireframe>[0]);
      },
    });
  }

  private formatDesignSystem(system: {
    name: string;
    colors: Record<string, string>;
    typography: {
      fontFamily: string;
      headings: Record<string, string>;
      body: string;
      small: string;
    };
    spacing: Record<string, string>;
    borderRadius: Record<string, string>;
  }): string {
    let output = `# Design System: ${system.name}\n\n`;

    output += `## Colors\n\`\`\`css\n:root {\n`;
    Object.entries(system.colors).forEach(([key, value]) => {
      output += `  --color-${key}: ${value};\n`;
    });
    output += `}\n\`\`\`\n\n`;

    output += `## Typography\n`;
    output += `- **Font Family:** ${system.typography.fontFamily}\n`;
    output += `- **Headings:**\n`;
    Object.entries(system.typography.headings).forEach(([key, value]) => {
      output += `  - ${key}: ${value}\n`;
    });
    output += `- **Body:** ${system.typography.body}\n`;
    output += `- **Small:** ${system.typography.small}\n\n`;

    output += `## Spacing\n`;
    Object.entries(system.spacing).forEach(([key, value]) => {
      output += `- ${key}: ${value}\n`;
    });
    output += `\n`;

    output += `## Border Radius\n`;
    Object.entries(system.borderRadius).forEach(([key, value]) => {
      output += `- ${key}: ${value}\n`;
    });

    return output;
  }

  private formatComponentSpec(spec: {
    name: string;
    description: string;
    props: Array<{
      name: string;
      type: string;
      required: boolean;
      description: string;
      defaultValue?: string;
    }>;
    variants?: string[];
    states?: string[];
    accessibility?: string[];
  }): string {
    let output = `# Component: ${spec.name}\n\n`;
    output += `## Description\n${spec.description}\n\n`;

    output += `## Props\n| Name | Type | Required | Default | Description |\n`;
    output += `|------|------|----------|---------|-------------|\n`;
    spec.props.forEach((prop) => {
      output += `| ${prop.name} | \`${prop.type}\` | ${prop.required ? 'Yes' : 'No'} | ${prop.defaultValue || '-'} | ${prop.description} |\n`;
    });
    output += `\n`;

    if (spec.variants && spec.variants.length > 0) {
      output += `## Variants\n`;
      spec.variants.forEach((v) => {
        output += `- ${v}\n`;
      });
      output += `\n`;
    }

    if (spec.states && spec.states.length > 0) {
      output += `## States\n`;
      spec.states.forEach((s) => {
        output += `- ${s}\n`;
      });
      output += `\n`;
    }

    if (spec.accessibility && spec.accessibility.length > 0) {
      output += `## Accessibility\n`;
      spec.accessibility.forEach((a) => {
        output += `- ${a}\n`;
      });
    }

    return output;
  }

  private formatWireframe(wireframe: {
    screenName: string;
    layout: string;
    sections: Array<{
      name: string;
      position: string;
      content: string[];
    }>;
    interactions?: string[];
    responsive?: {
      mobile?: string;
      tablet?: string;
      desktop?: string;
    };
  }): string {
    let output = `# Wireframe: ${wireframe.screenName}\n\n`;
    output += `## Layout\n${wireframe.layout}\n\n`;

    output += `## Sections\n`;
    wireframe.sections.forEach((section) => {
      output += `### ${section.name}\n`;
      output += `**Position:** ${section.position}\n\n`;
      output += `**Content:**\n`;
      section.content.forEach((item) => {
        output += `- ${item}\n`;
      });
      output += `\n`;
    });

    if (wireframe.interactions && wireframe.interactions.length > 0) {
      output += `## Interactions\n`;
      wireframe.interactions.forEach((i) => {
        output += `- ${i}\n`;
      });
      output += `\n`;
    }

    if (wireframe.responsive) {
      output += `## Responsive Behavior\n`;
      if (wireframe.responsive.mobile) {
        output += `- **Mobile:** ${wireframe.responsive.mobile}\n`;
      }
      if (wireframe.responsive.tablet) {
        output += `- **Tablet:** ${wireframe.responsive.tablet}\n`;
      }
      if (wireframe.responsive.desktop) {
        output += `- **Desktop:** ${wireframe.responsive.desktop}\n`;
      }
    }

    return output;
  }
}
