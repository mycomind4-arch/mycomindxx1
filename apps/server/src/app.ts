import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { desc, eq } from 'drizzle-orm';
import { cp, mkdir, access } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { simpleGit } from 'simple-git';
import { rollbackRun } from './checkpoint-manager';
import { db, schema } from './db';
import { cancelRun, getRun, getRunEvents, startRun, type RunMode } from './run-manager';
import { sqlite } from './db';

export const projectsRoot = resolve(process.env.MYCOMIND_PROJECTS_ROOT || resolve(process.cwd(), 'workspace/projects'));
export const templateRoot = resolve(process.cwd(), 'templates/react-vite-tailwind');
export function slugify(name: string): string { return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64); }
const exists = async (path: string) => access(path).then(() => true).catch(() => false);
export const app = new Hono();
app.get('/health', (c) => c.json({ ok: true, app: 'MycoMind XX1', localOnly: true, runtime: 'typescript' }));
app.get('/api/projects', async (c) => c.json({ projects: await db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)) }));

app.post('/api/projects/:id/runs', async (c) => {
  const projectId = c.req.param('id');
  const body: { prompt?: string; mode?: string } = await c.req.json<{ prompt?: string; mode?: string }>().catch(() => ({}));
  const prompt = String(body.prompt || '').trim().slice(0, 6000);
  const mode = (body.mode || 'codex') as RunMode;
  if (!prompt) return c.json({ error: 'Enter a build request.' }, 400);
  if (mode !== 'codex' && mode !== 'fake') return c.json({ error: 'Unknown agent mode.' }, 400);
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, projectId)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const projectPath = resolve(project.path);
  if (!projectPath.startsWith(projectsRoot + sep) || !await exists(projectPath)) return c.json({ error: 'Project path is outside the local workspace.' }, 400);
  const runId = startRun({ id: project.id, path: projectPath, agent_thread_id: project.agentThreadId }, prompt, mode);
  return c.json({ run: getRun(runId) }, 202);
});

app.get('/api/runs/:id', (c) => {
  const run = getRun(c.req.param('id'));
  return run ? c.json({ run }) : c.json({ error: 'Run not found.' }, 404);
});

app.post('/api/runs/:id/cancel', (c) => {
  const id = c.req.param('id');
  const run = getRun(id);
  if (!run) return c.json({ error: 'Run not found.' }, 404);
  if (!cancelRun(id)) return c.json({ error: 'Run is no longer active.' }, 409);
  return c.json({ ok: true, status: 'cancelling' }, 202);
});

app.get('/api/runs/:id/events', (c) => {
  const id = c.req.param('id');
  if (!getRun(id)) return c.json({ error: 'Run not found.' }, 404);
  return streamSSE(c, async (stream) => {
    let aborted = false;
    let lastSeq = 0;
    stream.onAbort(() => { aborted = true; });
    while (!aborted) {
      const events = getRunEvents(id, lastSeq);
      for (const event of events) {
        await stream.writeSSE({ id: String(event.seq), event: event.kind, data: event.payload_json });
        lastSeq = event.seq;
      }
      const run = getRun(id);
      if (!run || ['unverified', 'verified', 'failed', 'cancelled'].includes(run.status)) break;
      await stream.sleep(250);
    }
  });
});

app.post('/api/projects', async (c) => {
  const body: { name?: string } = await c.req.json<{ name?: string }>().catch(() => ({ name: '' }));
  const name = String(body.name || '').trim().slice(0, 80);
  const slug = slugify(name);
  if (!name || !slug) return c.json({ error: 'Enter a project name.' }, 400);
  await mkdir(projectsRoot, { recursive: true });
  const target = resolve(projectsRoot, slug);
  if (!target.startsWith(projectsRoot + sep) || await exists(target)) return c.json({ error: 'A project with that name already exists.' }, 409);
  if (!await exists(templateRoot)) return c.json({ error: 'The local project template is missing.' }, 500);
  try {
    await cp(templateRoot, target, { recursive: true });
    const git = simpleGit(target);
    await git.init();
    await git.addConfig('user.name', 'MycoMind');
    await git.addConfig('user.email', 'mycomind@localhost');
    await git.add('.');
    await git.commit('mycomind: initial project');
    const now = new Date().toISOString();
    const project = { id: randomUUID(), slug, name, path: target, template: 'react-vite-tailwind', agentRuntime: 'codex', agentThreadId: null, previewPort: null, createdAt: now, updatedAt: now };
    await db.insert(schema.projects).values(project);
    return c.json({ project }, 201);
  } catch (error) {
    await import('node:fs/promises').then(({ rm }) => rm(target, { recursive: true, force: true }));
    return c.json({ error: error instanceof Error ? error.message : 'Project creation failed.' }, 500);
  }
});

import { getPreview, listPreviews, startPreview, stopPreview } from './preview-manager';


app.get('/api/projects/:id/checkpoints', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const latest = sqlite.prepare("SELECT * FROM runs WHERE project_id = ? AND mode = 'codex' AND pre_ref IS NOT NULL ORDER BY started_at DESC LIMIT 1").get(project.id) as { id: string; pre_ref: string; post_ref: string | null; status: string } | undefined;
  if (!latest?.post_ref) return c.json({ checkpoint: null });
  const git = simpleGit(project.path);
  const raw = await git.raw(['diff', '--name-status', latest.pre_ref, latest.post_ref]);
  const changes = raw.split('\n').filter(Boolean).map(line => { const [status, ...parts] = line.split('\t'); return { status, path: parts.join(' → ') }; });
  const current = (await git.revparse(['HEAD'])).trim();
  const clean = (await git.status()).isClean();
  return c.json({ checkpoint: { runId: latest.id, preRef: latest.pre_ref, postRef: latest.post_ref, status: latest.status, changes, rollbackAvailable: latest.pre_ref !== latest.post_ref && current === latest.post_ref && clean, currentMatches: current === latest.post_ref, clean } });
});

app.post('/api/projects/:id/checkpoints/:runId/rollback', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  const run = sqlite.prepare("SELECT pre_ref, post_ref FROM runs WHERE id = ? AND project_id = ? AND mode = 'codex'").get(c.req.param('runId'), project.id) as { pre_ref: string | null; post_ref: string | null } | undefined;
  if (!run?.pre_ref || !run.post_ref) return c.json({ error: 'No complete Git checkpoint exists for this run.' }, 404);
  try {
    await rollbackRun(project.path, run.pre_ref, run.post_ref);
    return c.json({ ok: true, message: 'Project restored to its pre-run Git checkpoint.' });
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Rollback was not completed.' }, 409);
  }
});

app.get('/api/previews', (c) => c.json({ previews: listPreviews() }));
app.get('/api/projects/:id/preview', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  return c.json({ preview: getPreview(project.id) });
});
app.post('/api/projects/:id/preview', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try {
    const preview = await startPreview({ id: project.id, path: project.path }, projectsRoot);
    return c.json({ preview }, 202);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Preview could not start.' }, 400);
  }
});
app.delete('/api/projects/:id/preview', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  return c.json({ preview: stopPreview(project.id) });
});
app.get('/api/projects/:id/preview/events', async (c) => {
  const id = c.req.param('id');
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, id)).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  return streamSSE(c, async (stream) => {
    let aborted = false;
    let lastSignature = '';
    stream.onAbort(() => { aborted = true; });
    while (!aborted) {
      const preview = getPreview(id);
      const signature = JSON.stringify({ status: preview.status, port: preview.port, url: preview.url, error: preview.error, logs: preview.logs });
      if (signature !== lastSignature) {
        await stream.writeSSE({ event: 'preview.update', data: JSON.stringify(preview) });
        lastSignature = signature;
      }
      if (['failed', 'stopped'].includes(preview.status)) break;
      await stream.sleep(300);
    }
  });
});

import { getLatestVerification, verifyProject } from './verification-manager';
app.get('/api/projects/:id/verification', (c) => c.json({ verification: getLatestVerification(c.req.param('id')) }));
app.post('/api/projects/:id/verification', async (c) => {
  const [project] = await db.select().from(schema.projects).where(eq(schema.projects.id, c.req.param('id'))).limit(1);
  if (!project) return c.json({ error: 'Project not found.' }, 404);
  try {
    const verification = await verifyProject({ id: project.id, path: project.path }, projectsRoot);
    return c.json({ verification }, verification.status === 'verified' ? 200 : 422);
  } catch (error) {
    return c.json({ error: error instanceof Error ? error.message : 'Verification failed.' }, 400);
  }
});
