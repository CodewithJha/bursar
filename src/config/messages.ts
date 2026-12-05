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

/** Non-fatal notices returned in the envelope's warnings. */
export const WARNINGS = {
  jiraTruncated: 'Some linked Jira work was not loaded, so progress may be understated.',
  jiraLinkFailed: 'Jira did not answer for some links, so their work is missing from this status.',
  letterTruncated: 'The award letter was cut at the size limit, so later clauses may be missing.',
  skippedRecords: 'Some stored records could not be read and were left out.',
} as const;
