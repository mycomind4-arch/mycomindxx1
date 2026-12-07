import { Codex, type ThreadEvent } from '@openai/codex-sdk';
import type { AdapterEvent } from './fake';

import { codexMcpServers } from '../plugin-manager';

export async function* runCodexAdapter(
  prompt: string,
  workingDirectory: string,
  existingThreadId: string | null,
  signal: AbortSignal,
  onThreadId: (threadId: string) => void
): AsyncGenerator<AdapterEvent> {
  const mcpServers = codexMcpServers();
  const codex = new Codex({ config: Object.keys(mcpServers).length ? { mcp_servers: mcpServers as never } : undefined });
  const options = {
    workingDirectory,
    sandboxMode: 'workspace-write' as const,
    approvalPolicy: 'on-request' as const,
    networkAccessEnabled: false,
    threadSource: 'mycomind-xx1'
  };
  const thread = existingThreadId ? codex.resumeThread(existingThreadId, options) : codex.startThread(options);
  const pluginIds = Object.keys(mcpServers);
  const agentPrompt = pluginIds.length
    ? `MycoMind connected integrations are available through MCP tools: ${pluginIds.join(', ')}. When the user asks to open, inspect, search, or use one, use its tools directly rather than merely describing how. Prefer read-only discovery first. Before destructive or externally visible actions (delete, send, publish, modify, purchase), explain the action and obtain confirmation. Never expose credentials.\n\nUser request: ${prompt}`
    : prompt;
  const { events } = await thread.runStreamed(agentPrompt, { signal });
  for await (const event of events) {
    if (event.type === 'thread.started') onThreadId(event.thread_id);
    const mapped = mapCodexEvent(event);
    if (mapped?.kind === 'error') throw new Error(mapped.payload.message);
    if (mapped) yield mapped;
  }
}

function mapCodexEvent(event: ThreadEvent): AdapterEvent | null {
  if (event.type === 'error') return { kind: 'error', payload: { message: event.message } };
  if (event.type === 'turn.failed') return { kind: 'error', payload: { message: event.error.message } };
  if (event.type === 'item.completed' || event.type === 'item.updated' || event.type === 'item.started') {
    const item = event.item;
    if (item.type === 'agent_message') return event.type === 'item.completed' ? { kind: 'message', payload: { text: item.text } } : null;
    if (item.type === 'command_execution') {
      return { kind: 'command', payload: { command: item.command, status: item.status === 'in_progress' ? 'started' : item.status, output: item.aggregated_output, exitCode: item.exit_code } };
    }
    if (item.type === 'file_change' && event.type === 'item.completed') {
      return { kind: 'file_change', payload: { changes: item.changes.map(change => ({ path: change.path, kind: change.kind })) } };
    }
    if (item.type === 'error') return { kind: 'error', payload: { message: item.message } };
  }
  return null;
}
