import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACTIONS } from '../config/keys';

const prompt = readFileSync(
  join(import.meta.dirname, '../../resource/agent/prompts/advisor.txt'),
  'utf8',
);

describe('advisor prompt', () => {
  it('names every action by its manifest key', () => {
    for (const key of Object.values(ACTIONS)) expect(prompt).toContain(key);
  });

  it('names only actions that exist', () => {
    const named = prompt.match(/\b(?:get|save|list|build|publish)-[a-z-]+/g) ?? [];
    for (const key of new Set(named)) expect(Object.values(ACTIONS)).toContain(key);
  });

  it.each([
    ['numbers only from tool output', /Never state a number[^.]*not in tool output/],
    [
      'confirmation before saving',
      /Never save or publish anything before the user has seen a preview/,
    ],
    ['incomplete on tool errors', /say the result is incomplete/],
    ['no emoji', /No emoji/],
    ['headings exempt from citations', /Headings need no citation/],
    [
      'citation before the full stop',
      /before the closing punctuation[^]*"Trained 12 coaches \[PROJ-1\]\."/,
    ],
  ])('states the rule: %s', (_rule, pattern) => {
    expect(prompt).toMatch(pattern);
  });
});
