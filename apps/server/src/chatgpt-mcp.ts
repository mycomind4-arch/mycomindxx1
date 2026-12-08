import { timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { desc, eq } from 'drizzle-orm';
import { db, schema } from './db';
import { callPluginTool } from './plugin-manager';

const port = Number(process.env.MYCOMIND_CHATGPT_MCP_PORT || 4327);
const host = process.env.MYCOMIND_CHATGPT_MCP_HOST || '127.0.0.1';
const token = process.env.MYCOMIND_CHATGPT_MCP_TOKEN || '';
const projectsRoot = resolve(process.env.MYCOMIND_PROJECTS_ROOT || resolve(process.cwd(), 'workspace/projects'));
const blockedParts = new Set(['.git', 'node_modules', '.next', '.nuxt', '.output', '.turbo', '.cache', 'dist', 'build', 'coverage']);

function authorized(req: IncomingMessage) {
  const header = req.headers.authorization || '';
  const supplied = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || !supplied) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function createChatGPTMcpServer() {
  const server = new McpServer({ name: 'mycomind-chatgpt', version: '0.1.0' });

  server.registerTool('mycomind_list_projects', {
    description: 'List projects in the connected MycoMind XX1 workspace. Returns project IDs, names, paths and last update times. Read-only.',
    inputSchema: {},
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  }, async () => {
    const projects = await db.select({
      id: schema.projects.id, name: schema.projects.name, slug: schema.projects.slug,
      path: schema.projects.path, updatedAt: schema.projects.updatedAt,
      template: schema.projects.template
    }).from(schema.projects).orderBy(desc(schema.projects.updatedAt)).limit(100);
    return { content: [{ type: 'text', text: JSON.stringify(projects, null, 2) }] };
  });

  server.registerTool('mycomind_get_project_status', {
    description: 'Get a MycoMind project summary and its five most recent agent runs. Read-only.',
    inputSchema: { projectId: z.string().min(1).max(128) },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  }, async ({ projectId }) => {
    const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
    if (!project) throw new Error('Project not found.');
    const runs = await db.select({
      id: schema.runs.id, status: schema.runs.status, prompt: schema.runs.prompt,
      startedAt: schema.runs.startedAt, endedAt: schema.runs.endedAt, error: schema.runs.error
    }).from(schema.runs).where(eq(schema.runs.projectId, projectId)).orderBy(desc(schema.runs.startedAt)).limit(5);
    return { content: [{ type: 'text', text: JSON.stringify({ project: { id: project.id, name: project.name, slug: project.slug, updatedAt: project.updatedAt, template: project.template }, recentRuns: runs }, null, 2) }] };
  });

  server.registerTool('mycomind_read_project_file', {
    description: 'Read a bounded text file from a selected MycoMind project. Secrets, environment files, dependency folders, build output, hidden Git data and paths outside the project are blocked. Read-only.',
    inputSchema: {
      projectId: z.string().min(1).max(128),
      path: z.string().min(1).max(500)
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  }, async ({ projectId, path }) => {
    const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
    if (!project) throw new Error('Project not found.');
    const root = resolve(project.path);
    if (!root.startsWith(projectsRoot + sep)) throw new Error('Project is outside the configured MycoMind projects directory.');
    const normalized = path.replace(/\\/g, '/').replace(/^\/+/, '');
    const parts = normalized.split('/');
    if (!normalized || parts.some(part => !part || part === '.' || part === '..' || blockedParts.has(part) || /^\.env($|\.)/i.test(part) || /^(credentials|secret)/i.test(part))) {
      throw new Error('That file path is restricted.');
    }
    const target = resolve(root, normalized);
    if (!target.startsWith(root + sep)) throw new Error('File path is outside this project.');

    // Validate the canonical project root too: a project directory can itself be
    // a symlink whose resolved target escapes the configured workspace.
    const [projectsRootReal, rootReal, targetReal] = await Promise.all([
      realpath(projectsRoot),
      realpath(root),
      realpath(target)
    ]);
    if (rootReal === projectsRootReal || !rootReal.startsWith(projectsRootReal + sep)) {
      throw new Error('Project resolves outside the configured MycoMind projects directory.');
    }
    if (!targetReal.startsWith(rootReal + sep)) throw new Error('Symbolic links outside the project are blocked.');
    const info = await lstat(target);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error('Only regular files can be read.');
    if (info.size > 256 * 1024) throw new Error('File exceeds the 256 KB read limit.');
    const content = await readFile(target, 'utf8');
    return { content: [{ type: 'text', text: JSON.stringify({ project: project.name, path: normalized, size: info.size, content }) }] };
  });

  server.registerTool('mycomind_search_component_library', {
    description: 'Search the reusable MycoMind component and engine library. Returns matching items and compatibility notes. Read-only.',
    inputSchema: {
      query: z.string().min(1).max(300),
      category: z.string().max(100).optional()
    },
    annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false }
  }, async ({ query, category }) => {
    const args: Record<string, unknown> = { query, limit: 15 };
    if (category) args.category = category;
    const result = await callPluginTool('mycomind-library', 'mycomind_library_search', args);
    return { content: [{ type: 'text', text: JSON.stringify(result) }] };
  });

  return server;
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url || '/', 'http://127.0.0.1');
  if (url.pathname !== '/mcp') {
    res.writeHead(404, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found.' }));
    return;
  }
  if (!authorized(req)) {
    res.writeHead(401, { 'content-type': 'application/json', 'www-authenticate': 'Bearer' });
    res.end(JSON.stringify({ error: 'Unauthorized.' }));
    return;
  }
  if (req.method !== 'POST' && req.method !== 'GET' && req.method !== 'DELETE') {
    res.writeHead(405, { allow: 'GET, POST, DELETE' });
    res.end();
    return;
  }

  const mcp = createChatGPTMcpServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  try {
    await mcp.connect(transport);
    await transport.handleRequest(req, res);
  } catch (error) {
    if (!res.headersSent) {
      res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'MCP request failed.' }));
    }
  } finally {
    await transport.close().catch(() => {});
    await mcp.close().catch(() => {});
  }
}

export function startChatGPTMcpServer() {
  if (!token) {
    console.log('[chatgpt-mcp] Disabled: set MYCOMIND_CHATGPT_MCP_TOKEN to enable the authenticated endpoint.');
    return null;
  }
  const http = createServer((req, res) => { void handle(req, res); });
  http.listen(port, host, () => console.log(`[chatgpt-mcp] Listening at http://${host}:${port}/mcp`));
  return http;
}
