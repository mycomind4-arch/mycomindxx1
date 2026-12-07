import { serve } from '@hono/node-server';
import { app } from './app';
import { stopAllPreviews } from './preview-manager';
const port = Number(process.env.PORT || 4326);
serve({ fetch: app.fetch, hostname: '127.0.0.1', port });
console.log(`MycoMind XX1 API listening at http://127.0.0.1:${port}`);
const shutdown = () => { stopAllPreviews(); process.exit(0); };
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
