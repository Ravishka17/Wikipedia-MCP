import { Application, Request, Response, NextFunction } from 'express';
import { McpServer, createMcpHandler } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import { MCPServer, SERVER_NAME, SERVER_VERSION, PROTOCOL_VERSION } from '../mcp-server.js';
import { mcpLimiter } from '../middleware.js';
import { registerTools, registerPrompts } from '../toolRegistrations.js';

// ── Per-request server factory ────────────────────────────────────────────────
// Vercel's serverless model is inherently stateless — there is no persistent
// process between requests.  createMcpHandler calls this factory once per HTTP
// request, delegating all actual logic to the stateless mcpHelper instance.
function createRequestServer(mcpHelper: MCPServer): McpServer {
  const server = new McpServer({
    name: SERVER_NAME,
    version: SERVER_VERSION
  });
  registerTools(server, mcpHelper);
  registerPrompts(server, mcpHelper);
  return server;
}

export function registerMcpRoutes(app: Application, mcpHelper: MCPServer): void {

  // One handler serves every client (SDK v2, MCP spec 2026-07-28):
  //  - 2026-07-28 clients: stateless requests, no `initialize`, per-request _meta
  //  - 2025-era clients that open with `initialize`: served statelessly from the
  //    same factory (createMcpHandler's default `legacy: 'stateless'`)
  // No sessions, no Mcp-Session-Id, no standalone GET stream, no DELETE.
  const handler = createMcpHandler(() => createRequestServer(mcpHelper), {
    onerror: (error) => console.error('MCP handler error:', error.message)
  });

  // Wraps the web-standard `{ fetch }` handler as a Node (req, res, body) handler.
  const nodeHandler = toNodeHandler(handler, {
    onerror: (error) => console.error('MCP adapter error:', error.message)
  });

  // ── POST /mcp — the only MCP channel ───────────────────────────────────────
  // express.json() has already parsed the body, so it is passed through as
  // `parsedBody` instead of letting the adapter re-read the stream.
  app.post('/mcp', mcpLimiter, async (req: Request, res: Response, next: NextFunction) => {
    try {
      await nodeHandler(req, res, req.body);
    } catch (error) {
      console.error('MCP POST error:', error);
      if (!res.headersSent) {
        next(error);
      }
    }
  });

  // ── GET /mcp ───────────────────────────────────────────────────────────────
  // The 2026-07-28 transport has no standalone GET stream.  Clients that ask
  // for one (Accept: text/event-stream) get 405; a plain GET returns a small
  // status document that is handy for checking a deployment with curl.
  app.get('/mcp', mcpLimiter, (req: Request, res: Response) => {
    const accept = req.headers.accept ?? '';
    if (accept.includes('text/event-stream')) {
      res.status(405).set('Allow', 'POST, OPTIONS').end();
      return;
    }
    res.json({
      status: 'MCP endpoint active',
      name: SERVER_NAME,
      version: SERVER_VERSION,
      transport: 'Streamable HTTP (POST only, stateless)',
      protocolVersions: [PROTOCOL_VERSION],
      legacyClients: 'Clients that send an initialize request are still served (2025-era revisions)'
    });
  });

  // ── DELETE /mcp ────────────────────────────────────────────────────────────
  // Sessions were removed in 2026-07-28, so there is nothing to terminate.
  app.delete('/mcp', (_req: Request, res: Response) => {
    res.status(405).set('Allow', 'POST, OPTIONS').end();
  });

  // ── Legacy /messages shim ──────────────────────────────────────────────────
  app.post('/messages', (_req: Request, res: Response) => {
    res.status(200).json({
      message: 'Use POST /mcp for MCP protocol communication.',
      instruction: 'Connect via Streamable HTTP transport (POST /mcp).'
    });
  });
}
