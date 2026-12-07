import { Codex, type ThreadEvent } from '@openai/codex-sdk';
import type { AdapterEvent } from './fake';

const codex = new Codex();

export async function* runCodexAdapter(
  prompt: string,
  workingDirectory: string,
  existingThreadId: string | null,
  signal: AbortSignal,
  onThreadId: (threadId: string) => void
): AsyncGenerator<AdapterEvent> {
  const options = {
    workingDirectory,
    sandboxMode: 'workspace-write' as const,
    approvalPolicy: 'on-request' as const,
    networkAccessEnabled: false,
    threadSource: 'mycomind-xx1'
  };
  const thread = existingThreadId ? codex.resumeThread(existingThreadId, options) : codex.startThread(options);
  const { events } = await thread.runStreamed(prompt, { signal });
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
