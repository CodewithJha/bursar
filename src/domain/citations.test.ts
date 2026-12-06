import { describe, expect, it } from 'vitest';
import { extractCitations, validateCitations } from './citations';

const pack = { allowedKeys: ['PROJ-1', 'PROJ-2'] };

describe('extractCitations', () => {
  it.each([
    ['empty text', '', []],
    ['no citations', 'We trained coaches.', []],
    ['one', 'Trained 12 coaches [PROJ-1].', ['PROJ-1']],
    ['unique, in first-seen order', 'A [PROJ-2] B [PROJ-1] C [PROJ-2].', ['PROJ-2', 'PROJ-1']],
    ['adjacent tokens', '[PROJ-1][PROJ-2]', ['PROJ-1', 'PROJ-2']],
    ['alphanumeric project key', 'See [AB2-30].', ['AB2-30']],
    ['malformed tokens ignored', '[rlt-1] [PROJ-] [PROJ 1] PROJ-1 [1-1]', []],
  ])('%s', (_name, text, expected) => {
    expect(extractCitations(text)).toEqual(expected);
  });

  it('gives the same result on repeated calls (no regex state leak)', () => {
    const text = 'x [PROJ-1] y';
    expect(extractCitations(text)).toEqual(extractCitations(text));
  });
});

describe('validateCitations', () => {
  const cases: [string, string, boolean, object[]][] = [
    ['empty text is valid', '', true, []],
    ['prose without figures needs no citation', 'The programme went well.', true, []],
    ['figure with an allowed citation', 'Trained 12 coaches [PROJ-1].', true, []],
    ['citation without a figure', 'Coaches were trained [PROJ-2].', true, []],
    [
      'figure without citation',
      'Trained 12 coaches.',
      false,
      [{ sentence: 'Trained 12 coaches.', reason: 'missing_citation', unknownKeys: [] }],
    ],
    [
      'unknown key',
      'Trained 12 coaches [PROJ-99].',
      false,
      [
        {
          sentence: 'Trained 12 coaches [PROJ-99].',
          reason: 'unknown_citation',
          unknownKeys: ['PROJ-99'],
        },
      ],
    ],
    [
      'one unknown among known keys',
      'Trained coaches [PROJ-1][PROJ-7].',
      false,
      [{ reason: 'unknown_citation', unknownKeys: ['PROJ-7'] }],
    ],
    [
      'a full stop inside a quoted title does not split the sentence',
      'Finished "3. Phase one" with 4 sessions [PROJ-1]. Reached 5 pupils.',
      false,
      [{ sentence: 'Reached 5 pupils.', reason: 'missing_citation' }],
    ],
    ['digits inside the citation do not count as a figure', 'Work finished [PROJ-1].', true, []],
    ['decimal figures stay in one sentence', 'Spend was 3.5 percent of budget [PROJ-2].', true, []],
    [
      'heading with a number is exempt',
      '## 2026 summary\n1. Trained 12 coaches [PROJ-1].',
      true,
      [],
    ],
    ['h1 and h6 headings are exempt', '# Year 2026\n###### Q3 2026', true, []],
    [
      'body sentence under a heading is still rejected',
      '## 2026 summary\nTrained 12 coaches.',
      false,
      [{ sentence: 'Trained 12 coaches.', reason: 'missing_citation' }],
    ],
    [
      'hash without a space is not a heading',
      '#2026 summary',
      false,
      [{ sentence: '#2026 summary', reason: 'missing_citation' }],
    ],
    [
      'list markers are stripped',
      '1. Trained 12 coaches [PROJ-1].\n- Held 3 events.',
      false,
      [{ sentence: 'Held 3 events.', reason: 'missing_citation' }],
    ],
    [
      'only the offending sentence is rejected',
      'Trained 12 coaches [PROJ-1]. Reached 300 children. Great work!',
      false,
      [{ sentence: 'Reached 300 children.', reason: 'missing_citation' }],
    ],
    [
      'citation after the full stop is a separate, uncited sentence',
      'Trained 12 coaches. [PROJ-1]',
      false,
      [{ sentence: 'Trained 12 coaches.', reason: 'missing_citation' }],
    ],
  ];

  it.each(cases)('%s', (_name, text, valid, rejected) => {
    const result = validateCitations(text, pack);
    expect(result.valid).toBe(valid);
    expect(result.rejected).toHaveLength(rejected.length);
    expect(result.rejected).toMatchObject(rejected);
  });

  it('rejects every citation when the pack allows none', () => {
    expect(validateCitations('Done [PROJ-1].', { allowedKeys: [] }).valid).toBe(false);
  });

  it('is deterministic', () => {
    const text = 'Trained 12 coaches. Done [PROJ-9].';
    expect(validateCitations(text, pack)).toEqual(validateCitations(text, pack));
  });
});
