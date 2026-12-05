export const LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

/** Defaults for every tunable; env.ts overrides them per environment. */
export const DEFAULTS = {
  logLevel: 'info',
  /** Ratio of the period by which elapsed time may exceed progress before At risk. */
  atRiskGap: 0.15,
  /** Days before a report due date when a positive gap flags risk. */
  reportLeadDays: 14,
  /** Jira search maxResults (the API allows at most 100). */
  jiraPageSize: 100,
  /** Jira pages fetched per status call; hitting it sets truncated. */
  jiraMaxPages: 5,
  /** Characters of award-letter text returned to the agent. */
  maxLetterChars: 60_000,
  featureTwg: true,
  featureScheduler: false,
  featureDemoSeed: false,
} as const;

/** Environment variable names (declared in docs/DEPLOYMENT.md). */
export const ENV_VARS = {
  logLevel: 'BURSAR_LOG_LEVEL',
  atRiskGap: 'BURSAR_AT_RISK_GAP',
  reportLeadDays: 'BURSAR_REPORT_LEAD_DAYS',
  jiraPageSize: 'BURSAR_JIRA_PAGE_SIZE',
  jiraMaxPages: 'BURSAR_JIRA_MAX_PAGES',
  maxLetterChars: 'BURSAR_MAX_LETTER_CHARS',
  featureTwg: 'BURSAR_FEATURE_TWG',
  featureScheduler: 'BURSAR_FEATURE_SCHEDULER',
  featureDemoSeed: 'BURSAR_FEATURE_DEMO_SEED',
} as const;

/** Upper bound the Jira search API accepts for maxResults. */
export const JIRA_MAX_PAGE_SIZE = 100;
