import { describe, expect, it } from 'vitest';
import { REPORT_TEXT } from '../../config/messages';
import type { EvidencePack } from '../../domain/evidence';
import type { ReportPage } from '../../services/ports';
import { buildReportBody, escapeStorage } from './pageBuilder';

const pack: EvidencePack = {
  period: { start: '2026-01-01', end: '2026-06-30' },
  items: [
    {
      obligationId: 'o1',
      title: 'Train coaches',
      kind: 'deliverable',
      target: 3,
      unit: 'coaches',
      completed: [
        { key: 'PROJ-1', summary: 'Run session' },
        { key: 'PROJ-2', summary: 'Mentor' },
      ],
    },
  ],
  gaps: [{ obligationId: 'o1', title: 'Train coaches', completed: 2, target: 3 }],
  allowedKeys: ['PROJ-1', 'PROJ-2'],
};
const page = (overrides: Partial<ReportPage> = {}): ReportPage => ({
  parentPageId: '1',
  title: 't',
  narrative: 'Trained 2 coaches [PROJ-1] [PROJ-2].',
  pack,
  incomplete: false,
  ...overrides,
});
const macro = (key: string): string =>
  `<ac:structured-macro ac:name="jira" ac:schema-version="1"><ac:parameter ac:name="key">${key}</ac:parameter></ac:structured-macro>`;

describe('escapeStorage', () => {
  it('escapes markup characters and drops control characters', () => {
    expect(escapeStorage('<a href="x">&\'b\u0000\u0007</a>')).toBe(
      '&lt;a href=&quot;x&quot;&gt;&amp;&#39;b&lt;/a&gt;',
    );
  });
});

describe('buildReportBody', () => {
  const body = buildReportBody(page());

  it('has Summary, Evidence and Gaps sections in order', () => {
    const { narrative, evidence, gaps } = REPORT_TEXT.headings;
    const at = [narrative, evidence, gaps].map((name) => body.indexOf(`<h2>${name}</h2>`));
    expect(at.every((index) => index >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  it('turns each citation in the narrative into an issue link', () => {
    expect(body).toContain(`<p>Trained 2 coaches ${macro('PROJ-1')} ${macro('PROJ-2')}.</p>`);
  });

  it('lists the completed issues of each obligation with links in the evidence table', () => {
    expect(body).toContain(
      `<tr><td>Train coaches</td><td>3 coaches</td><td>2</td><td>${macro('PROJ-1')} Run session<br />${macro('PROJ-2')} Mentor</td></tr>`,
    );
  });

  it('lists gaps with their counts', () => {
    expect(body).toContain(`<li>${REPORT_TEXT.gapLine('Train coaches', 2, 3)}</li>`);
  });

  it('says there are no gaps when there are none', () => {
    expect(buildReportBody(page({ pack: { ...pack, gaps: [] } }))).toContain(REPORT_TEXT.noGaps);
  });

  it('builds a valid page from an empty pack', () => {
    const empty = buildReportBody(
      page({
        narrative: REPORT_TEXT.nothingCompleted,
        pack: { ...pack, items: [], gaps: [], allowedKeys: [] },
      }),
    );
    expect(empty).toContain(`<p>${REPORT_TEXT.nothingCompleted}</p>`);
    expect(empty).toContain('<table><tbody><tr><th>');
    expect(empty).not.toContain('ac:structured-macro');
  });

  it('warns on the page when Jira data was incomplete', () => {
    expect(body).not.toContain(REPORT_TEXT.incomplete);
    expect(buildReportBody(page({ incomplete: true }))).toContain(
      `<strong>${REPORT_TEXT.incomplete}</strong>`,
    );
  });

  it('renders headings below the section level and groups list items', () => {
    const out = buildReportBody(
      page({ narrative: '# Results\n- Trained 1 coach [PROJ-1].\n- Mentored 1 [PROJ-2].\nDone.' }),
    );
    expect(out).toContain('<h3>Results</h3><ul><li>Trained 1 coach');
    expect(out).toContain('</li></ul><p>Done.</p>');
    expect(out).toContain(`<li>Mentored 1 ${macro('PROJ-2')}.</li>`);
  });

  it('escapes narrative, titles and issue summaries so no markup gets through', () => {
    const evil = '<script>alert(1)</script> & "q"';
    const out = buildReportBody(
      page({
        narrative: `# ${evil}\n${evil} [PROJ-1]`,
        pack: {
          ...pack,
          items: [
            {
              obligationId: 'o1',
              title: evil,
              kind: 'deliverable',
              unit: '<b>',
              target: 1,
              completed: [{ key: 'PROJ-1', summary: evil }],
            },
          ],
          gaps: [{ obligationId: 'o1', title: evil, completed: 0, target: 1 }],
        },
      }),
    );
    expect(out).not.toContain('<script');
    expect(out).not.toContain('<b>');
    expect(out).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;q&quot;');
  });

  it('writes a key that is not an issue key as text, never as a macro parameter', () => {
    const out = buildReportBody(
      page({
        pack: {
          ...pack,
          items: [{ ...pack.items[0]!, completed: [{ key: '"><x/>', summary: 's' }] }],
        },
      }),
    );
    expect(out).not.toContain('<x/>');
    expect(out).toContain('&quot;&gt;&lt;x/&gt; s');
  });
});
