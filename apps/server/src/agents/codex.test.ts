import { describe, expect, it } from 'vitest';
import { buildCodexPrompt } from './codex';

describe('Codex capability and reuse instructions', () => {
  it('leaves the user prompt unchanged when no integrations are connected', () => {
    const request = 'Build a small invoice tracker.';
    expect(buildCodexPrompt(request, [])).toBe(request);
  });

  it('names only the integrations actually configured for this instance', () => {
    const prompt = buildCodexPrompt('Inspect my app.', ['mycomind-library', 'original-tools']);
    expect(prompt).toContain('mycomind-library, original-tools');
    expect(prompt).toContain('User request: Inspect my app.');
  });

  it('requires library discovery before creating duplicate UI or engine code', () => {
    const prompt = buildCodexPrompt('Add a reusable table.', ['mycomind-library']);
    expect(prompt).toContain('mycomind_library_search');
    expect(prompt).toContain('mycomind_library_inspect');
    expect(prompt).toContain('mycomind_library_read_file');
    expect(prompt).toContain('mycomind_library_stage');
    expect(prompt).toContain('preserve its license');
  });

  it('keeps Capability Foundry scoped to platform extensions and inert review staging', () => {
    const prompt = buildCodexPrompt('Add a new MycoMind tool.', ['original-tools']);
    expect(prompt).toContain('not ordinary features inside the selected project');
    expect(prompt).toContain('capability_propose');
    expect(prompt).toContain('capability_stage');
    expect(prompt).toContain('one-time approval');
    expect(prompt).toContain('staging is not installation');
    expect(prompt).toContain('nothing is activated automatically');
  });

  it('protects credentials and does not promise unsupported integrations are configured', () => {
    const prompt = buildCodexPrompt('Add subscriptions.', ['mycomind-library']);
    expect(prompt).toContain('Never assume Stripe, Lob, credentials');
    expect(prompt).toContain('Do not ask the user to paste API keys or tokens into chat');
    expect(prompt).toContain('Never write secret values into source files');
  });

  it('keeps MycoMind-level MCP server changes out of a selected user project', () => {
    const prompt = buildCodexPrompt('Add an MCP server to MycoMind.', ['original-tools']);
    expect(prompt).toContain('Do not modify MycoMind itself from inside a selected user project');
    expect(prompt).toContain('Plugins page');
    expect(prompt).toContain('only connect servers the user has chosen and trusts');
  });
});
