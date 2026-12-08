import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

// ChatGPT Desktop starts this process from its own working directory.
// Resolve XX1 from this source file so the connector always opens the right workspace.
const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
process.chdir(projectRoot);

const { registerMycoMindLibraryPlugin, connectPlugin, closePluginConnections } = await import('./plugin-manager');
const { createChatGPTMcpServer } = await import('./chatgpt-mcp');

try {
  registerMycoMindLibraryPlugin();
  await connectPlugin('mycomind-library');
} catch (error) {
  console.error('[chatgpt-local-mcp] Component library connection unavailable:', error instanceof Error ? error.message : error);
}

const server = createChatGPTMcpServer();
const transport = new StdioServerTransport();
await server.connect(transport);
console.error('[chatgpt-local-mcp] MycoMind XX1 local MCP app connected.');

const shutdown = async () => {
  await server.close().catch(() => {});
  await closePluginConnections().catch(() => {});
  process.exit(0);
};
process.once('SIGINT', () => { void shutdown(); });
process.once('SIGTERM', () => { void shutdown(); });
