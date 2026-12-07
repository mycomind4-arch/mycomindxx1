import { describe, expect, it } from 'vitest';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

describe('MycoMind starter', () => {
  it('provides a mount point for the React application', async () => {
    const html = await readFile(resolve(process.cwd(), 'index.html'), 'utf8');
    expect(html).toContain('id="root"');
    expect(html).toContain('/src/main.tsx');
  });

  it('mounts the starter application into the root element', async () => {
    const entry = await readFile(resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    expect(entry).toContain("createRoot(document.getElementById('root')");
    expect(entry).toContain('Your new app');
  });
});
