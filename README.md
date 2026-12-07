# MycoMind XX1

A clean, local-first MycoMind rebuild. It reuses maintained packages and focused upstream infrastructure while keeping the MycoMind-specific execution loop small and testable.

## Interface

- Solid black, borderless workspace.
- Collapsible ChatGPT-style text navigation: New chat, Apps, Library, Plugins, Projects and Recent Conversations.
- Persistent low-profile composer.
- Quiet controls and responsive layout.
- Streamed run activity appears in the selected project.

## Architecture

- TypeScript monorepo; one local Node API plus local child processes.
- Hono API on `127.0.0.1:4326`.
- Vite + React UI on `127.0.0.1:5174`.
- SQLite with Drizzle schema; database stored under `~/.mycomind-xx1/`.
- Project workspaces under `workspace/projects/`; each new project gets a vendored React/Vite starter and its own initial Git checkpoint.
- Official Codex TypeScript SDK adapter for real agent runs.
- Deterministic fake adapter for pipeline tests without model calls or file modifications.
- Run events persist in SQLite and stream/replay over Server-Sent Events.
- Cancellation uses an abort signal passed through the Codex SDK.
- Independent Playwright-based verifier is planned for M3.

## Run

Requirements: Node.js 18+, npm and Git.

```bash
npm install
./run.sh
```

Open http://127.0.0.1:5174. API health: http://127.0.0.1:4326/health.

## Build runs

1. Create or select a project.
2. Leave the composer mode as **Codex** for a real agent run (requires local Codex authentication and available account usage).
3. Switch to **Fake test** to test run creation, event streaming and cancellation without calling a model.
4. Run results currently finish as `unverified`. Independent verification is not implemented yet; neither fake runs nor agent self-reports count as verified builds.

## Development checks

```bash
npm run typecheck
npm test
npm run build
npm audit
```

## Reuse-first policy

See `third_party/UPSTREAMS.md`. Prefer focused packages and maintained public infrastructure over rebuilding commodity systems. Preserve licenses and notices for copied source. Do not copy restricted/fair-source portions of other projects.

## Local-only boundaries

No authentication, cloud hosting, multi-tenancy, telemetry, paid provider fallback or remote access in v1. Bind services to loopback. The original root-level Python backend and React frontend remain preserved as reference material and are not part of the active TypeScript runtime.
