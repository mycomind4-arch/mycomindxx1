import { describe, expect, it } from 'vitest';
import { app, slugify } from './app';
describe('MycoMind local API', () => {
  it('reports local-only health', async () => { const response = await app.request('/health'); expect(response.status).toBe(200); await expect(response.json()).resolves.toMatchObject({ ok: true, localOnly: true }); });
  it('normalizes project names into safe slugs', () => { expect(slugify('My First Project!')).toBe('my-first-project'); expect(slugify('../../bad')).toBe('bad'); });
  it('lists projects as a collection', async () => { const response = await app.request('/api/projects'); expect(response.status).toBe(200); await expect(response.json()).resolves.toHaveProperty('projects'); });
});
