import { serve } from '@hono/node-server';
import { app } from './app';
import { stopAllPreviews } from './preview-manager';
import { closePluginConnections, initializePlugins } from './plugin-manager';
import { startChatGPTMcpServer } from './chatgpt-mcp';
const port = Number(process.env.PORT || 4326);
serve({ fetch: app.fetch, hostname: '127.0.0.1', port });
console.log(`MycoMind XX1 API listening at http://127.0.0.1:${port}`);
let chatgptMcpServer: ReturnType<typeof startChatGPTMcpServer> = null;
void initializePlugins()
  .then(() => { chatgptMcpServer = startChatGPTMcpServer(); })
  .catch(error => console.warn('[plugins] Startup restore failed:', error));
const shutdown = () => {
  stopAllPreviews();
  chatgptMcpServer?.close();
  void closePluginConnections().finally(() => process.exit(0));
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
