import { Codex, type ThreadEvent } from '@openai/codex-sdk';
import type { AdapterEvent } from './fake';
import { codexMcpServers } from '../plugin-manager';

/**
 * Build the agent instructions from the integrations actually connected to this
 * MycoMind instance. Keep this as one prompt layer; do not add a separate router.
 */
export function buildCodexPrompt(prompt: string, pluginIds: string[]): string {
  if (pluginIds.length === 0) return prompt;

  return [
    `MycoMind connected integrations are available through MCP tools: ${pluginIds.join(', ')}.`,
    'For UI and engine work, search and inspect the MycoMind library before creating equivalents. Use mycomind_library_search, mycomind_library_inspect and mycomind_library_read_file to identify a suitable reusable item. Stage only the relevant item into the selected project with mycomind_library_stage, preserve its license, and inspect its scripts and dependencies before using it.',
    'Use Original MycoMind tools only when their declared schemas fit the task. Consult mycomind_original_tools_catalog for availability and exact input schemas. Low-risk, non-blocked tools are directly available. For a necessary medium/high-risk tool, request one-time approval using mycomind_request_tool_approval with the exact arguments and a clear reason. A request is not execution; the user must approve it in MycoMind Approvals. Never request approval for blocked tools, never treat an approval as blanket permission, and never claim an action ran while it is pending.',
    'Capability Foundry is only for a genuinely missing reusable MycoMind-level tool or platform extension, not ordinary features inside the selected project. Before proposing new code, search the existing component/engine library and original tool catalog. For a missing platform capability, use capability_propose to record the problem, intended behavior, acceptance criteria and risks; then, only after its own approval, use capability_stage to stage source and tests. Staged files are inert review artifacts: syntax checking is not execution, staging is not installation, and nothing is activated automatically. Report the staging path and checks accurately and wait for owner review before any manual integration.',
    'For integrations in the selected project, prefer an existing library adapter or provider recipe. Never assume Stripe, Lob, credentials, or any other provider is configured just because the user requests it. Do not ask the user to paste API keys or tokens into chat; identify the required environment-variable names and let the user configure secret values through their trusted local environment. Never write secret values into source files, logs, prompts, or saved recipes.',
    'Do not modify MycoMind itself from inside a selected user project. MycoMind-level MCP server connections are managed from the Plugins page; the existing Add an MCP server flow saves the command, arguments and environment-variable names, and connecting starts that local command. Only connect servers the user has chosen and trusts.',
    `User request: ${prompt}`
  ].join('\\n\\n');
}

export async function* runCodexAdapter(
  prompt: string,
  workingDirectory: string,
  existingThreadId: string | null,
  signal: AbortSignal,
  onThreadId: (threadId: string) => void
): AsyncGenerator<AdapterEvent> {
  const previousProjectPath = process.env.MYCOMIND_PROJECT_PATH;
  process.env.MYCOMIND_PROJECT_PATH = workingDirectory;
  try {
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
    const agentPrompt = buildCodexPrompt(prompt, Object.keys(mcpServers));
    const { events } = await thread.runStreamed(agentPrompt, { signal });
    for await (const event of events) {
      if (event.type === 'thread.started') onThreadId(event.thread_id);
      const mapped = mapCodexEvent(event);
      if (mapped?.kind === 'error') throw new Error(mapped.payload.message);
      if (mapped) yield mapped;
    }
  } finally {
    if (previousProjectPath === undefined) delete process.env.MYCOMIND_PROJECT_PATH;
    else process.env.MYCOMIND_PROJECT_PATH = previousProjectPath;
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
