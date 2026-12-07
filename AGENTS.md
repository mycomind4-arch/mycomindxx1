# MycoMind XX1 engineering rules
- Local-only, single-user app. Bind services to 127.0.0.1. No accounts, cloud, telemetry, multi-tenancy or paid provider fallback.
- Adopt maintained packages and reusable repositories before writing infrastructure. Preserve upstream licenses/notices. Do not copy restricted/fair-source portions.
- Preserve the visual direction: solid black surfaces, text-first ChatGPT-style navigation, subtle controls, and a persistent low-profile composer.
- One small working capability at a time. The agent builds; MycoMind independently verifies.
- Keep acceptance tests outside generated project folders. The build agent cannot edit its own grading criteria.
- One agent, one thread, one prompt layer for v1. No swarms, registries, routers or autonomous self-modification until the milestone suite passes.
- GhostDesk and desktop-control tools are deferred; use only if ordinary workspace and browser tools cannot do the job.
- Never label a run verified based on an agent's self-report or a successful process exit alone.
- Do not modify `/Users/macdizzle/Standalone`, `/Users/macdizzle/MycoMind-Experiments`, or `archive/python-prototype` as part of normal development.
