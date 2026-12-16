import type { McpServer, GetPromptResult } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { MCPServer } from './mcp-server.js';
import { formatToolResult } from './utils.js';
import { getToolsList } from './toolDefinitions.js';

// ── Tool registrations ────────────────────────────────────────────────────────
// SDK v2: `server.tool(name, shape, cb)` was replaced by
// `server.registerTool(name, { inputSchema: z.object({...}) }, cb)`.
// Descriptions come from toolDefinitions.ts (single source of truth) so MCP
// clients see the usage rules for every tool.

const TOOL_DESCRIPTIONS = new Map<string, string>(
  getToolsList().map((t) => [t.name, t.description] as [string, string])
);

export function registerTools(mcpServer: McpServer, mcpHelper: MCPServer): void {
  mcpServer.registerTool('search_wikipedia',
    {
      description: TOOL_DESCRIPTIONS.get('search_wikipedia'),
      inputSchema: z.object({
        query: z.string().max(500),
        limit: z.number().optional(),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('search_wikipedia', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('get_article',
    {
      description: TOOL_DESCRIPTIONS.get('get_article'),
      inputSchema: z.object({
        title: z.string().max(300),
        full: z.boolean().optional(),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('get_article', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('get_article_from_url',
    {
      description: TOOL_DESCRIPTIONS.get('get_article_from_url'),
      inputSchema: z.object({
        url: z.string().max(2000),
        full: z.boolean().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('get_article_from_url', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('get_summary',
    {
      description: TOOL_DESCRIPTIONS.get('get_summary'),
      inputSchema: z.object({
        title: z.string().max(300),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('get_summary', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('get_sections',
    {
      description: TOOL_DESCRIPTIONS.get('get_sections'),
      inputSchema: z.object({
        title: z.string().max(300),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('get_sections', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('get_links',
    {
      description: TOOL_DESCRIPTIONS.get('get_links'),
      inputSchema: z.object({
        title: z.string().max(300),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('get_links', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('get_coordinates',
    {
      description: TOOL_DESCRIPTIONS.get('get_coordinates'),
      inputSchema: z.object({
        title: z.string().max(300),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('get_coordinates', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('get_related_topics',
    {
      description: TOOL_DESCRIPTIONS.get('get_related_topics'),
      inputSchema: z.object({
        title: z.string().max(300),
        limit: z.number().optional(),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('get_related_topics', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('summarize_article_for_query',
    {
      description: TOOL_DESCRIPTIONS.get('summarize_article_for_query'),
      inputSchema: z.object({
        title: z.string().max(300),
        query: z.string().max(500),
        max_length: z.number().optional(),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('summarize_article_for_query', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('summarize_article_section',
    {
      description: TOOL_DESCRIPTIONS.get('summarize_article_section'),
      inputSchema: z.object({
        title: z.string().max(300),
        section_title: z.string().max(300),
        max_length: z.number().optional(),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('summarize_article_section', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('extract_key_facts',
    {
      description: TOOL_DESCRIPTIONS.get('extract_key_facts'),
      inputSchema: z.object({
        title: z.string().max(300),
        topic_within_article: z.string().max(300).optional(),
        count: z.number().optional(),
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('extract_key_facts', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('test_wikipedia_connectivity',
    {
      description: TOOL_DESCRIPTIONS.get('test_wikipedia_connectivity'),
      inputSchema: z.object({
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('test_wikipedia_connectivity', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('list_supported_countries',
    {
      description: TOOL_DESCRIPTIONS.get('list_supported_countries'),
      inputSchema: z.object({
        language: z.string().optional(),
        country: z.string().optional()
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('list_supported_countries', args);
      return formatToolResult(result);
    }
  );

  mcpServer.registerTool('multi_search_wikipedia',
    {
      description: TOOL_DESCRIPTIONS.get('multi_search_wikipedia'),
      inputSchema: z.object({
        searches: z.array(z.object({
          query: z.string().max(500),
          language: z.string().optional(),
          country: z.string().optional(),
          limit: z.number().optional()
        })).min(1).max(20)
      })
    },
    async (args) => {
      const result = await mcpHelper.executeTool('multi_search_wikipedia', args);
      return formatToolResult(result);
    }
  );
}

// ── Prompt registrations ──────────────────────────────────────────────────────
// Registers the three prompts defined in prompts.ts with the SDK McpServer so
// they are advertised via prompts/list and served via prompts/get over the
// Streamable HTTP transport, just like tools.
// SDK v2: `argsSchema` must be a schema object, so the per-argument Zod
// fields are wrapped with z.object().

export function registerPrompts(mcpServer: McpServer, mcpHelper: MCPServer): void {
  const promptDefs = mcpHelper.getPromptsList();

  for (const def of promptDefs) {
    const args = def.arguments ?? [];

    if (args.length === 0) {
      // No parameters
      mcpServer.registerPrompt(
        def.name,
        { description: def.description },
        async () => mcpHelper.getPrompt(def.name, {}) as GetPromptResult
      );
    } else {
      // Build a Zod schema from the argument definitions
      const argsShape: Record<string, z.ZodString | z.ZodOptional<z.ZodString>> = {};
      for (const arg of args) {
        argsShape[arg.name] = arg.required
          ? z.string().describe(arg.description ?? arg.name)
          : z.string().optional().describe(arg.description ?? arg.name) as z.ZodOptional<z.ZodString>;
      }

      mcpServer.registerPrompt(
        def.name,
        { description: def.description, argsSchema: z.object(argsShape) },
        async (promptArgs) =>
          mcpHelper.getPrompt(def.name, promptArgs as Record<string, string>) as GetPromptResult
      );
    }
  }
}
