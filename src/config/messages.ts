import { ERROR_CODES, type ErrorCode } from './keys';

/** User-safe text per error code; details go to the log, never here. */
export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  [ERROR_CODES.validationFailed]: 'Some of the input is not valid.',
  [ERROR_CODES.notFound]: 'The requested item does not exist.',
  [ERROR_CODES.configInvalid]:
    'The app configuration is invalid. Ask an administrator to check it.',
  [ERROR_CODES.storageFailed]: 'Bursar could not read or write its data. Try again.',
  [ERROR_CODES.upstreamFailed]: 'Jira or Confluence did not respond as expected. Try again.',
  [ERROR_CODES.migrationFailed]: 'Bursar could not update its stored data. Try again later.',
  [ERROR_CODES.internal]: 'Something went wrong. Try again.',
};

/** Text written into published report pages and the default narrative. */
export const REPORT_TEXT = {
  title: (grant: string, start: string, end: string, stamp: string): string =>
    `${grant}: report for ${start} to ${end} (${stamp})`,
  nothingCompleted: 'No issues were completed in this period.',
  completedLine: (title: string, count: number, keys: readonly string[]): string =>
    `${title}: ${String(count)} completed ${keys.map((key) => `[${key}]`).join(' ')}.`,
  headings: { narrative: 'Summary', evidence: 'Evidence', gaps: 'Gaps' },
  evidenceColumns: {
    obligation: 'Obligation',
    target: 'Target',
    completed: 'Completed',
    issues: 'Issues',
  },
  noGaps: 'Every obligation has completed work that meets its target.',
  gapLine: (title: string, completed: number, target: number | undefined): string =>
    target === undefined
      ? `${title}: ${String(completed)} completed, no target stated.`
      : `${title}: ${String(completed)} completed of a target of ${String(target)}.`,
  incomplete: 'Some linked Jira work could not be loaded, so counts here may be understated.',
} as const;

/** Non-fatal notices returned in the envelope's warnings. */
export const WARNINGS = {
  jiraTruncated: 'Some linked Jira work was not loaded, so progress may be understated.',
  jiraLinkFailed: 'Jira did not answer for some links, so their work is missing from this status.',
  letterTruncated: 'The award letter was cut at the size limit, so later clauses may be missing.',
  twgIncomplete: 'Related context may be incomplete: Teamwork Graph did not return everything.',
  skippedRecords: 'Some stored records could not be read and were left out.',
} as const;
