import { z } from 'zod';
import type { BaseLLMProvider } from '../providers/base.js';
import { BaseAgent } from './base.js';
import type { AgentConfig } from './types.js';
import { BACKEND_PROMPT } from '../prompts/index.js';

export class BackendAgent extends BaseAgent {
  constructor(provider: BaseLLMProvider, customPrompt?: string) {
    const config: AgentConfig = {
      role: 'backend',
      name: 'Backend Developer',
      description:
        'Designs APIs, implements business logic, creates database schemas, and handles server-side architecture',
      systemPrompt: customPrompt || BACKEND_PROMPT,
      temperature: 0.4,
    };
    super(provider, config);
  }

  protected registerTools(): void {
    this.registerTool({
      tool: {
        name: 'create_api_endpoint',
        description: 'Create a REST API endpoint',
        parameters: z.object({
          path: z.string().describe('API path (e.g., /api/users)'),
          method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
          description: z.string().describe('What this endpoint does'),
          requestBody: z
            .object({
              type: z.string(),
              properties: z.record(z.object({
                type: z.string(),
                required: z.boolean().optional(),
                description: z.string().optional(),
              })),
            })
            .optional(),
          responseBody: z.object({
            type: z.string(),
            properties: z.record(z.object({
              type: z.string(),
              description: z.string().optional(),
            })),
          }),
          authentication: z.boolean().default(true),
        }),
      },
      definition: this.createToolDefinition(
        'create_api_endpoint',
        'Create a REST API endpoint',
        z.object({
          path: z.string().describe('API path (e.g., /api/users)'),
          method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
          description: z.string().describe('What this endpoint does'),
          requestBody: z
            .object({
              type: z.string(),
              properties: z.record(z.object({
                type: z.string(),
                required: z.boolean().optional(),
                description: z.string().optional(),
              })),
            })
            .optional(),
          responseBody: z.object({
            type: z.string(),
            properties: z.record(z.object({
              type: z.string(),
              description: z.string().optional(),
            })),
          }),
          authentication: z.boolean().default(true),
        })
      ),
      execute: async (args) => {
        return this.generateEndpoint(args as Parameters<typeof this.generateEndpoint>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_database_schema',
        description: 'Create a database schema/model',
        parameters: z.object({
          name: z.string().describe('Model/table name'),
          type: z.enum(['prisma', 'typeorm', 'mongoose', 'sql']),
          fields: z.array(
            z.object({
              name: z.string(),
              type: z.string(),
              primary: z.boolean().optional(),
              unique: z.boolean().optional(),
              nullable: z.boolean().optional(),
              default: z.string().optional(),
              relation: z
                .object({
                  model: z.string(),
                  type: z.enum(['one-to-one', 'one-to-many', 'many-to-many']),
                })
                .optional(),
            })
          ),
          indexes: z.array(z.array(z.string())).optional(),
        }),
      },
      definition: this.createToolDefinition(
        'create_database_schema',
        'Create a database schema/model',
        z.object({
          name: z.string().describe('Model/table name'),
          type: z.enum(['prisma', 'typeorm', 'mongoose', 'sql']),
          fields: z.array(
            z.object({
              name: z.string(),
              type: z.string(),
              primary: z.boolean().optional(),
              unique: z.boolean().optional(),
              nullable: z.boolean().optional(),
              default: z.string().optional(),
              relation: z
                .object({
                  model: z.string(),
                  type: z.enum(['one-to-one', 'one-to-many', 'many-to-many']),
                })
                .optional(),
            })
          ),
          indexes: z.array(z.array(z.string())).optional(),
        })
      ),
      execute: async (args) => {
        return this.generateSchema(args as Parameters<typeof this.generateSchema>[0]);
      },
    });

    this.registerTool({
      tool: {
        name: 'create_service',
        description: 'Create a service/business logic class',
        parameters: z.object({
          name: z.string().describe('Service name'),
          description: z.string(),
          dependencies: z.array(z.string()).optional(),
          methods: z.array(
            z.object({
              name: z.string(),
              description: z.string(),
              parameters: z.array(z.object({
                name: z.string(),
                type: z.string(),
              })).optional(),
              returnType: z.string(),
              isAsync: z.boolean().default(true),
            })
          ),
        }),
      },
      definition: this.createToolDefinition(
        'create_service',
        'Create a service/business logic class',
        z.object({
          name: z.string().describe('Service name'),
          description: z.string(),
          dependencies: z.array(z.string()).optional(),
          methods: z.array(
            z.object({
              name: z.string(),
              description: z.string(),
              parameters: z.array(z.object({
                name: z.string(),
                type: z.string(),
              })).optional(),
              returnType: z.string(),
              isAsync: z.boolean().default(true),
            })
          ),
        })
      ),
      execute: async (args) => {
        return this.generateService(args as Parameters<typeof this.generateService>[0]);
      },
    });
  }

  private generateEndpoint(spec: {
    path: string;
    method: string;
    description: string;
    requestBody?: {
      type: string;
      properties: Record<string, { type: string; required?: boolean; description?: string }>;
    };
    responseBody: {
      type: string;
      properties: Record<string, { type: string; description?: string }>;
    };
    authentication: boolean;
  }): string {
    let code = `// ${spec.description}\n`;
    code += `// ${spec.method} ${spec.path}\n\n`;

    if (spec.requestBody) {
      code += `interface ${spec.requestBody.type} {\n`;
      Object.entries(spec.requestBody.properties).forEach(([name, prop]) => {
        code += `  ${name}${prop.required ? '' : '?'}: ${prop.type};${prop.description ? ` // ${prop.description}` : ''}\n`;
      });
      code += `}\n\n`;
    }

    code += `interface ${spec.responseBody.type} {\n`;
    Object.entries(spec.responseBody.properties).forEach(([name, prop]) => {
      code += `  ${name}: ${prop.type};${prop.description ? ` // ${prop.description}` : ''}\n`;
    });
    code += `}\n\n`;

    code += `export async function handle${spec.method.charAt(0) + spec.method.slice(1).toLowerCase()}(\n`;
    code += `  req: Request,\n  res: Response\n): Promise<void> {\n`;

    if (spec.authentication) {
      code += `  // Authentication check\n`;
      code += `  const user = await authenticateRequest(req);\n`;
      code += `  if (!user) {\n`;
      code += `    res.status(401).json({ error: 'Unauthorized' });\n`;
      code += `    return;\n`;
      code += `  }\n\n`;
    }

    code += `  try {\n`;
    if (spec.requestBody) {
      code += `    const body: ${spec.requestBody.type} = req.body;\n`;
      code += `    // Validate request body\n\n`;
    }
    code += `    // Business logic here\n`;
    code += `    const result: ${spec.responseBody.type} = {} as ${spec.responseBody.type};\n\n`;
    code += `    res.json(result);\n`;
    code += `  } catch (error) {\n`;
    code += `    res.status(500).json({ error: 'Internal server error' });\n`;
    code += `  }\n`;
    code += `}\n`;

    return `\`\`\`typescript\n${code}\`\`\``;
  }

  private generateSchema(spec: {
    name: string;
    type: string;
    fields: Array<{
      name: string;
      type: string;
      primary?: boolean;
      unique?: boolean;
      nullable?: boolean;
      default?: string;
      relation?: { model: string; type: string };
    }>;
    indexes?: string[][];
  }): string {
    let code = '';

    switch (spec.type) {
      case 'prisma':
        code = this.generatePrismaSchema(spec);
        break;
      case 'typeorm':
        code = this.generateTypeORMSchema(spec);
        break;
      case 'mongoose':
        code = this.generateMongooseSchema(spec);
        break;
      default:
        code = this.generateSQLSchema(spec);
    }

    return code;
  }

  private generatePrismaSchema(spec: {
    name: string;
    fields: Array<{
      name: string;
      type: string;
      primary?: boolean;
      unique?: boolean;
      nullable?: boolean;
      default?: string;
      relation?: { model: string; type: string };
    }>;
    indexes?: string[][];
  }): string {
    let code = `model ${spec.name} {\n`;

    spec.fields.forEach((field) => {
      let line = `  ${field.name} `;
      line += field.type;
      if (field.nullable) line += '?';
      if (field.primary) line += ' @id';
      if (field.unique) line += ' @unique';
      if (field.default) line += ` @default(${field.default})`;
      if (field.relation) {
        line += ` @relation(fields: [${field.name}Id], references: [id])`;
      }
      code += line + '\n';
    });

    if (spec.indexes && spec.indexes.length > 0) {
      code += '\n';
      spec.indexes.forEach((idx) => {
        code += `  @@index([${idx.join(', ')}])\n`;
      });
    }

    code += `}\n`;
    return `\`\`\`prisma\n${code}\`\`\``;
  }

  private generateTypeORMSchema(spec: {
    name: string;
    fields: Array<{
      name: string;
      type: string;
      primary?: boolean;
      unique?: boolean;
      nullable?: boolean;
      default?: string;
    }>;
  }): string {
    let code = `import { Entity, PrimaryGeneratedColumn, Column } from 'typeorm';\n\n`;
    code += `@Entity()\nexport class ${spec.name} {\n`;

    spec.fields.forEach((field) => {
      if (field.primary) {
        code += `  @PrimaryGeneratedColumn()\n`;
      } else {
        const options: string[] = [];
        if (field.unique) options.push('unique: true');
        if (field.nullable) options.push('nullable: true');
        if (field.default) options.push(`default: ${field.default}`);
        code += `  @Column(${options.length > 0 ? `{ ${options.join(', ')} }` : ''})\n`;
      }
      code += `  ${field.name}: ${this.mapToTSType(field.type)};\n\n`;
    });

    code += `}\n`;
    return `\`\`\`typescript\n${code}\`\`\``;
  }

  private generateMongooseSchema(spec: {
    name: string;
    fields: Array<{
      name: string;
      type: string;
      unique?: boolean;
      nullable?: boolean;
      default?: string;
    }>;
    indexes?: string[][];
  }): string {
    let code = `import mongoose, { Schema, Document } from 'mongoose';\n\n`;
    code += `export interface I${spec.name} extends Document {\n`;
    spec.fields.forEach((field) => {
      code += `  ${field.name}${field.nullable ? '?' : ''}: ${this.mapToTSType(field.type)};\n`;
    });
    code += `}\n\n`;

    code += `const ${spec.name}Schema = new Schema<I${spec.name}>({\n`;
    spec.fields.forEach((field) => {
      const options: string[] = [`type: ${this.mapToMongooseType(field.type)}`];
      if (field.unique) options.push('unique: true');
      if (!field.nullable) options.push('required: true');
      if (field.default) options.push(`default: ${field.default}`);
      code += `  ${field.name}: { ${options.join(', ')} },\n`;
    });
    code += `}, { timestamps: true });\n\n`;

    if (spec.indexes && spec.indexes.length > 0) {
      spec.indexes.forEach((idx) => {
        const indexObj = idx.map((f) => `${f}: 1`).join(', ');
        code += `${spec.name}Schema.index({ ${indexObj} });\n`;
      });
      code += '\n';
    }

    code += `export const ${spec.name} = mongoose.model<I${spec.name}>('${spec.name}', ${spec.name}Schema);\n`;
    return `\`\`\`typescript\n${code}\`\`\``;
  }

  private generateSQLSchema(spec: {
    name: string;
    fields: Array<{
      name: string;
      type: string;
      primary?: boolean;
      unique?: boolean;
      nullable?: boolean;
      default?: string;
    }>;
    indexes?: string[][];
  }): string {
    let code = `CREATE TABLE ${spec.name.toLowerCase()} (\n`;

    const fieldLines = spec.fields.map((field) => {
      let line = `  ${field.name} ${this.mapToSQLType(field.type)}`;
      if (field.primary) line += ' PRIMARY KEY';
      if (!field.nullable && !field.primary) line += ' NOT NULL';
      if (field.unique) line += ' UNIQUE';
      if (field.default) line += ` DEFAULT ${field.default}`;
      return line;
    });

    code += fieldLines.join(',\n');
    code += `\n);\n`;

    if (spec.indexes && spec.indexes.length > 0) {
      code += '\n';
      spec.indexes.forEach((idx, i) => {
        code += `CREATE INDEX idx_${spec.name.toLowerCase()}_${i} ON ${spec.name.toLowerCase()} (${idx.join(', ')});\n`;
      });
    }

    return `\`\`\`sql\n${code}\`\`\``;
  }

  private generateService(spec: {
    name: string;
    description: string;
    dependencies?: string[];
    methods: Array<{
      name: string;
      description: string;
      parameters?: Array<{ name: string; type: string }>;
      returnType: string;
      isAsync: boolean;
    }>;
  }): string {
    let code = `/**\n * ${spec.description}\n */\n`;
    code += `export class ${spec.name}Service {\n`;

    if (spec.dependencies && spec.dependencies.length > 0) {
      code += `  constructor(\n`;
      code += spec.dependencies.map((d) => `    private ${d.toLowerCase()}: ${d}`).join(',\n');
      code += `\n  ) {}\n\n`;
    }

    spec.methods.forEach((method) => {
      const params = method.parameters
        ? method.parameters.map((p) => `${p.name}: ${p.type}`).join(', ')
        : '';

      code += `  /**\n   * ${method.description}\n   */\n`;
      code += `  ${method.isAsync ? 'async ' : ''}${method.name}(${params}): ${method.isAsync ? `Promise<${method.returnType}>` : method.returnType} {\n`;
      code += `    // Implementation\n`;
      code += `    throw new Error('Not implemented');\n`;
      code += `  }\n\n`;
    });

    code += `}\n`;
    return `\`\`\`typescript\n${code}\`\`\``;
  }

  private mapToTSType(type: string): string {
    const mapping: Record<string, string> = {
      String: 'string',
      Int: 'number',
      Float: 'number',
      Boolean: 'boolean',
      DateTime: 'Date',
      Json: 'Record<string, unknown>',
    };
    return mapping[type] || type;
  }

  private mapToMongooseType(type: string): string {
    const mapping: Record<string, string> = {
      String: 'String',
      Int: 'Number',
      Float: 'Number',
      Boolean: 'Boolean',
      DateTime: 'Date',
      Json: 'Schema.Types.Mixed',
    };
    return mapping[type] || type;
  }

  private mapToSQLType(type: string): string {
    const mapping: Record<string, string> = {
      String: 'VARCHAR(255)',
      Int: 'INTEGER',
      Float: 'DECIMAL(10, 2)',
      Boolean: 'BOOLEAN',
      DateTime: 'TIMESTAMP',
      Json: 'JSONB',
    };
    return mapping[type] || type;
  }
}
