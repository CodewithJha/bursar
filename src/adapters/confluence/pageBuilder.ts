import {
  CITATION_KEY_PATTERN,
  ISSUE_KEY_PATTERN,
  LINE_PREFIX_PATTERN,
  MARKDOWN_HEADING_PATTERN,
  MAX_HEADING_LEVEL,
  NARRATIVE_HEADING_OFFSET,
  XML_FORBIDDEN_CHARS,
} from '../../config/constants';
import { REPORT_TEXT } from '../../config/messages';
import type { EvidenceItem } from '../../domain/evidence';
import type { ReportPage } from '../../services/ports';

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Makes any string safe as storage-format text or attribute content. */
export const escapeStorage = (text: string): string =>
  text.replace(XML_FORBIDDEN_CHARS, '').replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);

/** Jira issue macro; the key must look like an issue key or it is written as plain text. */
function issueLink(key: string): string {
  return ISSUE_KEY_PATTERN.test(key)
    ? `<ac:structured-macro ac:name="jira" ac:schema-version="1"><ac:parameter ac:name="key">${key}</ac:parameter></ac:structured-macro>`
    : escapeStorage(key);
}

/** Escapes the text, then turns each [KEY-1] citation into an issue link. */
function inline(text: string): string {
  return text
    .split(new RegExp(CITATION_KEY_PATTERN, 'g'))
    .map((part, index) => (index % 2 === 1 ? issueLink(part) : escapeStorage(part)))
    .join('');
}

const tag = (name: string, content: string): string => `<${name}>${content}</${name}>`;

/** Headings, list items and paragraphs from the small Markdown subset the narrative uses. */
function narrativeBlocks(narrative: string): string {
  const html: string[] = [];
  let items: string[] = [];
  const flush = (): void => {
    if (items.length > 0) html.push(tag('ul', items.join('')));
    items = [];
  };
  for (const line of narrative.split(/\n+/).filter((entry) => entry.trim() !== '')) {
    const heading = MARKDOWN_HEADING_PATTERN.exec(line);
    if (LINE_PREFIX_PATTERN.test(line)) {
      items.push(tag('li', inline(line.replace(LINE_PREFIX_PATTERN, '').trim())));
      continue;
    }
    flush();
    if (heading) {
      const level = Math.min(
        (heading[1]?.length ?? 1) + NARRATIVE_HEADING_OFFSET,
        MAX_HEADING_LEVEL,
      );
      html.push(tag(`h${String(level)}`, inline((heading[2] ?? '').trim())));
    } else {
      html.push(tag('p', inline(line.trim())));
    }
  }
  flush();
  return html.join('');
}

const targetText = ({ target, unit }: EvidenceItem): string =>
  target === undefined ? '' : escapeStorage([String(target), unit].filter(Boolean).join(' '));

function evidenceTable(items: readonly EvidenceItem[]): string {
  const columns = REPORT_TEXT.evidenceColumns;
  const head = tag(
    'tr',
    Object.values(columns)
      .map((name) => tag('th', escapeStorage(name)))
      .join(''),
  );
  const rows = items.map((item) =>
    tag(
      'tr',
      [
        tag('td', escapeStorage(item.title)),
        tag('td', targetText(item)),
        tag('td', String(item.completed.length)),
        tag(
          'td',
          item.completed
            .map(({ key, summary }) => `${issueLink(key)} ${escapeStorage(summary)}`)
            .join('<br />'),
        ),
      ].join(''),
    ),
  );
  return tag('table', tag('tbody', [head, ...rows].join('')));
}

/** The page body: the narrative, an evidence table built from the pack, and a Gaps section. */
export function buildReportBody({ narrative, pack, incomplete }: ReportPage): string {
  const { headings } = REPORT_TEXT;
  const gaps =
    pack.gaps.length === 0
      ? tag('p', escapeStorage(REPORT_TEXT.noGaps))
      : tag(
          'ul',
          pack.gaps
            .map((gap) =>
              tag('li', escapeStorage(REPORT_TEXT.gapLine(gap.title, gap.completed, gap.target))),
            )
            .join(''),
        );
  return [
    tag('h2', escapeStorage(headings.narrative)),
    incomplete ? tag('p', tag('strong', escapeStorage(REPORT_TEXT.incomplete))) : '',
    narrativeBlocks(narrative),
    tag('h2', escapeStorage(headings.evidence)),
    evidenceTable(pack.items),
    tag('h2', escapeStorage(headings.gaps)),
    gaps,
  ].join('');
}
