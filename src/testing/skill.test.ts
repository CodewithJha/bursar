import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

const root = join(import.meta.dirname, '../..');
const manifest = parse(readFileSync(join(root, 'manifest.yml'), 'utf8')) as {
  modules: {
    action: { key: string }[];
    'rovo:skill': { key: string; source: { dir: string }; dependencies: { tools: string[] } }[];
    'rovo:agent': { skills: string[] }[];
  };
};
const [skill] = manifest.modules['rovo:skill'];
const file = readFileSync(join(root, skill?.source.dir ?? '', 'SKILL.md'), 'utf8');
const front = /^---\n([^]*?)\n---\n/.exec(file)?.[1] ?? '';
const meta = parse(front) as { name: string; description: string; 'allowed-tools': string };
const body = file.slice(front.length);

describe('rovo skill', () => {
  it('has a name equal to its directory and a description of 50 to 1024 characters', () => {
    expect(meta.name).toBe(skill?.source.dir.split('/').at(-1));
    expect(meta.name.length).toBeLessThanOrEqual(55);
    expect(meta.description.length).toBeGreaterThanOrEqual(50);
    expect(meta.description.length).toBeLessThanOrEqual(1024);
  });

  it('depends on existing actions and allows every one of them', () => {
    const tools = skill?.dependencies.tools ?? [];
    const actions = manifest.modules.action.map((action) => action.key);
    for (const tool of tools) expect(actions).toContain(tool);
    expect(meta['allowed-tools'].split(' ').sort()).toEqual([...tools].sort());
    for (const tool of tools) expect(body).toContain(tool);
  });

  it('is offered to the advisor agent', () => {
    expect(manifest.modules['rovo:agent'][0]?.skills).toContain(skill?.key);
  });
});
