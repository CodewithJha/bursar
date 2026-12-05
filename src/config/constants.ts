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
  /** Jira custom field holding story points; it differs per site ("Story point estimate"). */
  jiraStoryPointsField: 'customfield_10016',
  /** Weight progress by story points instead of issue count (opt-in; count is the default). */
  progressByPoints: false,
  /** Characters of award-letter text returned to the agent. */
  maxLetterChars: 60_000,
  /** Teamwork Graph pages fetched per query (25 items each); hitting it marks the result incomplete. */
  twgMaxPages: 2,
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
  jiraStoryPointsField: 'BURSAR_JIRA_STORY_POINTS_FIELD',
  progressByPoints: 'BURSAR_PROGRESS_BY_POINTS',
  maxLetterChars: 'BURSAR_MAX_LETTER_CHARS',
  twgMaxPages: 'BURSAR_TWG_MAX_PAGES',
  featureTwg: 'BURSAR_FEATURE_TWG',
  featureScheduler: 'BURSAR_FEATURE_SCHEDULER',
  featureDemoSeed: 'BURSAR_FEATURE_DEMO_SEED',
} as const;

/** Version stamped on every stored record; bump with a migration when a record shape changes. */
export const SCHEMA_VERSION = 1;

/** Lifetime of the migration lock; long enough for one run, short enough to self-heal after a crash. */
export const MIGRATION_LOCK_TTL_SECONDS = 60;

export const GRANT_STATUSES = ['draft', 'active', 'closed'] as const;
export const OBLIGATION_KINDS = ['deliverable', 'indicator', 'report', 'restriction'] as const;
export const LINK_TYPES = ['issue', 'epic', 'jql'] as const;
/** Length of the YYYY-MM-DDTHH:mm:ss prefix of an ISO timestamp, used to keep report page titles unique. */
export const ISO_SECOND_LENGTH = 19;
export const REPORT_RUN_STATUSES = ['published', 'failed'] as const;

/** Input bounds in characters (or items) applied at every boundary. */
export const LIMITS = {
  titleChars: 200,
  textChars: 2000,
  idChars: 100,
  maxJqlChars: 1000,
  /** Size of the grantJson string an agent may submit. */
  maxGrantJsonChars: 20_000,
  listPageSize: 50,
  /** Also the largest page the Custom Entity Store returns, so one query lists them all. */
  maxObligationsPerGrant: 100,
  maxLinksPerObligation: 20,
  cursorChars: 500,
  /** Size of the narrative an agent may submit for a report. */
  maxNarrativeChars: 20_000,
} as const;

/** Stored in nextReportDue when a grant has no report scheduled: index range attributes must always be present, and this sorts last. */
export const NO_REPORT_DUE = '9999-12-31';

/** ISO 4217 alphabetic code. */
export const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/** Upper bound the Jira search API accepts for maxResults. */
export const JIRA_MAX_PAGE_SIZE = 100;

/** Issue key such as RLT-12, as accepted for issue and epic links. */
export const ISSUE_KEY_PATTERN = /^[A-Z][A-Z0-9]*-\d+$/;

export const HTTP_STATUS = {
  forbidden: 403,
  notFound: 404,
  tooManyRequests: 429,
  serverError: 500,
} as const;

/** Teamwork Graph curated queries return at most this many items per page. */
export const TWG_PAGE_SIZE = 25;

/** Teamwork Graph requires every operation named `[company]_[operation]` (company >= 3, operation >= 4 chars, <= 100 in total). */
export const TWG_OPERATION_COMPANY = 'bursar';
export const TWG_OPERATION_NAME = /^[A-Za-z0-9]{3,}_[A-Za-z0-9]{4,}$/;
export const TWG_OPERATION_NAME_MAX = 100;

/** Kinds of related item the Related context panel can show. */
export const RELATED_KINDS = ['page', 'person', 'issue'] as const;

/** Project keys looked up for related work per grant. */
export const MAX_RELATED_PROJECTS = 3;

export const MS_PER_SECOND = 1000;

/** Length of the YYYY-MM-DD prefix of an ISO timestamp. */
export const ISO_DATE_LENGTH = 10;

/** Retries for Jira and Confluence calls on 429 and 5xx; Retry-After wins over the backoff. */
export const RETRY = { maxAttempts: 3, baseDelayMs: 500, maxDelayMs: 10_000 } as const;

/** Jira field ids and values the adapter reads. */
export const JIRA = {
  fields: {
    summary: 'summary',
    status: 'status',
    dueDate: 'duedate',
    resolved: 'resolutiondate',
    categoryChanged: 'statuscategorychangedate',
    links: 'issuelinks',
  },
  doneCategory: 'done',
  /** Inward description of the issue link type that marks work as blocked. */
  blockedByInward: 'is blocked by',
} as const;

/** Storage-format (XHTML) tags that end a line of text. */
export const BLOCK_TAG_PATTERN = /<\/?(?:p|br|li|tr|h[1-6]|div|ul|ol|table)\b[^>]*>/gi;
export const ANY_TAG_PATTERN = /<[^>]*>/g;
export const CDATA_MARKER_PATTERN = /<!\[CDATA\[|\]\]>/g;
export const NUMERIC_ENTITY_PATTERN = /&#(x[0-9a-f]+|\d+);/gi;
export const NAMED_ENTITY_PATTERN = /&(amp|lt|gt|quot|apos|nbsp);/g;
export const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
} as const;
export const HEX_RADIX = 16;
export const DECIMAL_RADIX = 10;
export const MAX_CODE_POINT = 0x10ffff;

/** Confluence v2 page-create values. */
export const CONFLUENCE_PAGE = { status: 'current', representation: 'storage' } as const;

/** Narrative `#` headings render below the page's own h2 sections; HTML stops at h6. */
export const NARRATIVE_HEADING_OFFSET = 2;
export const MAX_HEADING_LEVEL = 6;
export const MARKDOWN_HEADING_PATTERN = /^\s*(#{1,6})\s+(.*)$/;
/** Characters XML 1.0 forbids; Confluence rejects a body that contains them. */
export const XML_FORBIDDEN_CHARS = /(?![\t\n\r])\p{Cc}/gu;

export const PROGRESS_MODES = ['count', 'points'] as const;

export const MS_PER_DAY = 86_400_000;

export const HEALTH_STATUSES = ['on_track', 'at_risk', 'overdue', 'complete', 'unlinked'] as const;

/** Machine-readable explanations attached to a health result; the UI maps them to copy. */
export const HEALTH_REASONS = {
  noLinkedWork: 'no_linked_work',
  allWorkDone: 'all_work_done',
  pastDue: 'past_due',
  behindSchedule: 'behind_schedule',
  blockedWork: 'blocked_work',
  overdueWork: 'overdue_work',
  reportDueSoon: 'report_due_soon',
  onSchedule: 'on_schedule',
} as const;

/** Obligation kinds that appear in an evidence pack. */
export const EVIDENCE_KINDS = ['deliverable', 'indicator'] as const;

/** Citation token such as [RLT-12]; capture group 1 is the issue key. Build a fresh global RegExp from it per use. */
export const CITATION_KEY_PATTERN = '\\[([A-Z][A-Z0-9]*-\\d+)\\]';
export const FIGURE_PATTERN = /\d/;
/** Markdown list or heading prefix stripped before a line is split into sentences. */
export const LINE_PREFIX_PATTERN = /^\s*(?:[-*]|\d+[.)])\s+/;
/** Markdown heading line; titles are not claims, so they are exempt from the citation check. */
export const HEADING_LINE_PATTERN = /^\s*#{1,6}\s/;
/** Sentence end followed by space, ignored when an odd number of straight double quotes remain (inside a quoted title). */
export const SENTENCE_BOUNDARY_PATTERN = /(?<=[.!?])\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/;
