# Upstream repository integration register

A reference is not an installed or operational integration.

| Project | Upstream | Intended use | Status |
|---|---|---|---|
| Dockview | https://github.com/dockview/dockview | Dockable panels, tab groups, layout serialization | Reference only; not in active UI |
| A2UI | https://github.com/google/A2UI | Declarative agent-to-UI protocol; allowlisted renderer only | Research reference |
| Pane | https://github.com/Fortylaunch/pane | Atomic UI primitives and agent-composed workspace patterns | Research reference |
| CopilotKit | https://github.com/CopilotKit/CopilotKit | Agent state synchronization and human-in-the-loop UI | Research reference |
| OpenHands | https://github.com/All-Hands-AI/OpenHands | Isolated coding-agent runtime option | Candidate adapter |
| n8n | https://github.com/n8n-io/n8n | Workflow execution service behind an adapter | Candidate adapter |
| Dify | https://github.com/langgenius/dify | LLM workflow and tool orchestration | Candidate adapter |
| Pipecat | https://github.com/pipecat-ai/pipecat | Realtime voice pipeline | Candidate adapter |
| LiveKit Agents | https://github.com/livekit/agents | Realtime voice/video agent runtime | Candidate adapter |
| Dyad | https://github.com/dyad-sh/dyad | App-builder workflow and project UX reference | Product reference only |
| bolt.diy | https://github.com/stackblitz-labs/bolt.diy | Prompt-to-app workflow reference | Product reference only |
| LobeChat | https://github.com/lobehub/lobehub | Plugin UX and provider-management patterns | Product reference only |
| MCP Registry | https://github.com/modelcontextprotocol/registry | MCP server discovery and registry patterns | Candidate adapter |

## Integration rules

- Preserve upstream license files and notices for copied source.
- Pin versions/commits before production integration.
- Prefer focused adapters/packages over merging entire competing products.
- Render only validated, registered UI components; never execute model-generated UI code directly.
- Every external engine needs a health check, permission model, timeout, error contract and uninstall path.

## MycoMind XX1 core implementation choices

| Project / package | Upstream | Intended use | Status |
|---|---|---|---|
| Hono | https://github.com/honojs/hono | Small local API and SSE endpoints | Integrated |
| Drizzle ORM | https://github.com/drizzle-team/drizzle-orm | Typed SQLite data access and schema | Integrated |
| better-sqlite3 | https://github.com/WiseLibs/better-sqlite3 | Local single-file database | Integrated |
| simple-git | https://github.com/steveukx/git-js | Per-project Git initialization and checkpoints | Integrated for initial project commit |
| Codex TypeScript SDK | https://github.com/openai/codex/tree/main/sdk/typescript | Default agent runtime, streamed thread events and cancellation | Integrated; live model test blocked by account usage limit |
| OpenCode SDK | https://github.com/anomalyco/opencode | Optional alternate runtime and local-model path | Deferred until M6 |
| Playwright Test | https://github.com/microsoft/playwright | Independent MycoMind-owned verifier | Planned for M3 |
| assistant-ui | https://github.com/assistant-ui/assistant-ui | Chat streaming, tools and approval UI primitives | Evaluate after M3 |
| shadcn/ui | https://github.com/shadcn-ui/ui | Accessible copy-in UI components | Evaluate selectively |
| MCPM | https://github.com/pathintegral-institute/mcpm.sh | Optional MCP server installation and profiles | Deferred until a real task needs MCP |

Dyad and bolt.diy remain product references for preview UX and project templates, not runtime dependencies. Do not copy fair-source Dyad `src/pro` code. Verify exact upstream revisions and licenses before vendoring source.
