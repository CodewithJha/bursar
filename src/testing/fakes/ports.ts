import { createLogger } from '../../observability/logger';
import type {
  ClockPort,
  PublisherPort,
  ReportPage,
  IdPort,
  JiraIssue,
  JiraPort,
  JiraSearchResult,
} from '../../services/ports';

export const silentLogger = createLogger('error', 'test', () => undefined);

export const fixedClock = (iso: string): ClockPort => ({ now: () => new Date(iso) });

/** Deterministic v4-shaped UUIDs: 00000000-0000-4000-8000-000000000001, ...002, ... */
export function sequentialIds(): IdPort {
  let next = 0;
  return {
    newId: () => {
      next += 1;
      return `00000000-0000-4000-8000-${String(next).padStart(12, '0')}`;
    },
  };
}

type FakeJira = JiraPort & { calls: { value: string; maxPages: number }[] };

/** Answers per link value; each answer is a result or a function of the page budget. */
export function fakeJira(
  answers: Record<string, Partial<JiraSearchResult> & { issues: JiraIssue[] }>,
): FakeJira {
  const calls: FakeJira['calls'] = [];
  return {
    calls,
    searchLinkedIssues({ value }, maxPages) {
      calls.push({ value, maxPages });
      const answer = answers[value];
      if (!answer) return Promise.reject(new Error(`no answer for ${value}`));
      return Promise.resolve({ truncated: false, pages: 1, ...answer });
    },
  };
}

export const issue = (key: string, overrides: Partial<JiraIssue> = {}): JiraIssue => ({
  key,
  summary: `Issue ${key}`,
  isDone: false,
  isBlocked: false,
  ...overrides,
});

/** Records the report pages it is asked to create; page ids count up from 1001. */
export function fakePublisher(): PublisherPort & { pages: ReportPage[] } {
  const pages: ReportPage[] = [];
  return {
    pages,
    createReportPage: (page) => {
      pages.push(page);
      const id = String(1000 + pages.length);
      return Promise.resolve({ id, url: `https://example.atlassian.net/wiki/pages/${id}` });
    },
  };
}
