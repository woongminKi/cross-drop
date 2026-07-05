import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
import type { Tool, ToolDefinition } from '../providers/types.js';

export interface ToolExecutor<T = unknown> {
  tool: Tool;
  definition: ToolDefinition;
  execute: (args: T) => Promise<string>;
}

export function createTool<T extends z.ZodType>(
  name: string,
  description: string,
  parameters: T,
  execute: (args: z.infer<T>) => Promise<string>
): ToolExecutor<z.infer<T>> {
  return {
    tool: {
      name,
      description,
      parameters,
    },
    definition: {
      type: 'function',
      function: {
        name,
        description,
        parameters: zodToJsonSchema(parameters) as Record<string, unknown>,
      },
    },
    execute,
  };
}

export const readFileTool = createTool(
  'read_file',
  'Read the contents of a file',
  z.object({
    path: z.string().describe('Path to the file to read'),
  }),
  async ({ path }) => {
    const fs = await import('fs/promises');
    try {
      const content = await fs.readFile(path, 'utf-8');
      return content;
    } catch (error) {
      return `Error reading file: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
);

export const writeFileTool = createTool(
  'write_file',
  'Write content to a file',
  z.object({
    path: z.string().describe('Path to the file to write'),
    content: z.string().describe('Content to write to the file'),
  }),
  async ({ path, content }) => {
    const fs = await import('fs/promises');
    const pathModule = await import('path');
    try {
      await fs.mkdir(pathModule.dirname(path), { recursive: true });
      await fs.writeFile(path, content, 'utf-8');
      return `File written successfully: ${path}`;
    } catch (error) {
      return `Error writing file: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
);

export const listFilesTool = createTool(
  'list_files',
  'List files in a directory',
  z.object({
    path: z.string().describe('Path to the directory'),
    recursive: z.boolean().optional().describe('Whether to list recursively'),
  }),
  async ({ path, recursive }) => {
    const fs = await import('fs/promises');
    const pathModule = await import('path');

    const listDir = async (dir: string): Promise<string[]> => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      const files: string[] = [];

      for (const entry of entries) {
        const fullPath = pathModule.join(dir, entry.name);
        if (entry.isDirectory() && recursive) {
          files.push(...(await listDir(fullPath)));
        } else {
          files.push(fullPath);
        }
      }

      return files;
    };

    try {
      const files = await listDir(path);
      return files.join('\n');
    } catch (error) {
      return `Error listing files: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
);

export const searchFilesTool = createTool(
  'search_files',
  'Search for files matching a pattern',
  z.object({
    directory: z.string().describe('Directory to search in'),
    pattern: z.string().describe('Search pattern (glob-like)'),
  }),
  async ({ directory, pattern }) => {
    const fs = await import('fs/promises');
    const pathModule = await import('path');

    const matchPattern = (filename: string, pat: string): boolean => {
      const regex = new RegExp(
        '^' + pat.replace(/\*/g, '.*').replace(/\?/g, '.') + '$'
      );
      return regex.test(filename);
    };

    const searchDir = async (dir: string): Promise<string[]> => {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      const matches: string[] = [];

      for (const entry of entries) {
        const fullPath = pathModule.join(dir, entry.name);
        if (entry.isDirectory()) {
          matches.push(...(await searchDir(fullPath)));
        } else if (matchPattern(entry.name, pattern)) {
          matches.push(fullPath);
        }
      }

      return matches;
    };

    try {
      const files = await searchDir(directory);
      return files.length > 0 ? files.join('\n') : 'No matching files found';
    } catch (error) {
      return `Error searching files: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
);

export const COMMON_TOOLS: ToolExecutor[] = [
  readFileTool,
  writeFileTool,
  listFilesTool,
  searchFilesTool,
];

export function getToolDefinitions(tools: ToolExecutor[]): ToolDefinition[] {
  return tools.map((t) => t.definition);
}
