# MycoMind XX1 build status

## M0 — local foundation: passed

- TypeScript workspace: React 19 + Vite UI, Hono API, SQLite + Drizzle schema.
- UI: `http://127.0.0.1:5174`; API: `http://127.0.0.1:4326`, loopback only.
- Project creation copies the local React/Vite starter and creates an initial Git commit.
- The original root-level Python backend and React frontend have been preserved as reference material; they are not part of the active TypeScript runtime.
- Production build and initial API tests passed.
- `npm audit`: 0 vulnerabilities at the last check.

## M1 — real run path: implemented; live Codex test blocked

- Added the official `@openai/codex-sdk` TypeScript package (0.174.0).
- Added a real adapter using streamed Codex thread events, resumable project threads and an abort signal.
- Codex runs are restricted to workspace-write, use on-request approvals, and have network access disabled.
- Added a deterministic fake adapter. It makes no model calls, executes no commands and changes no project files.
- Added run creation, run status, event replay over SSE, persistent SQLite events and cancellation endpoints.
- Connected the UI composer to the run API. It displays streamed messages, command activity and file changes, with a subtle Codex/Fake Test mode switch and cancel control.
- Fake pipeline end-to-end smoke test passed: project creation, run creation, event replay and terminal `unverified` state.
- Cancellation smoke test passed: cancel request accepted, terminal `cancelled` state and persisted cancellation event.
- Fake adapter unit tests cover deterministic event delivery and abort handling.

The real Codex adapter is wired to the official SDK but has not completed a live model-backed run. The local Codex account previously reported a usage limit through December 31, 2026. A fake run is never represented as a real build. Real agent completion is also marked `unverified` until M3's independent verifier exists.

## Remaining milestones

- M2: local preview manager, port allocation, health polling, logs and process cleanup.
- M3: independent install/typecheck/build/boot/HTTP/browser verifier and frozen acceptance checks.
- M4: bounded repair loop (maximum three attempts; stop on repeated failure signature).
- M5: per-run Git checkpoints, diff and rollback.
- M6: deterministic milestone suite and decision on additional runtimes/integrations.

## Current boundaries

- Local-only, single-user, no cloud accounts, telemetry or paid provider fallback.
- One agent and one thread per project. No agent swarm or self-modification.
- GhostDesk remains deferred; use ordinary local workspace tools first.
- No run is labelled verified based only on agent self-report or process exit.
