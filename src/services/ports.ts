import type { RELATED_KINDS } from '../config/constants';
import type { ENTITIES } from '../config/keys';
import type { EvidencePack } from '../domain/evidence';
import type { Grant, Link, Obligation, ReportRun, SchemaMeta } from '../contracts';

export type { Logger } from '../observability/logger';

export type EntityName = (typeof ENTITIES)[keyof typeof ENTITIES];

/** Stored record type per entity name. */
export type EntityRecords = {
  [ENTITIES.grant]: Grant;
  [ENTITIES.obligation]: Obligation;
  [ENTITIES.link]: Link;
  [ENTITIES.reportRun]: ReportRun;
};

export type IndexQuery = {
  index: string;
  partition?: readonly string[];
  /** Always bounded; callers page with the returned cursor. */
  limit: number;
  cursor?: string;
};

export type Page<T> = {
  items: T[];
  nextCursor?: string;
  /** Stored records that failed validation; they are logged and left out, never thrown. */
  skipped: number;
};

/** Records are validated on every read and write; ids come from the record itself. */
export type StoragePort = {
  get<E extends EntityName>(entity: E, id: string): Promise<EntityRecords[E] | undefined>;
  put<E extends EntityName>(entity: E, record: EntityRecords[E]): Promise<void>;
  remove(entity: EntityName, id: string): Promise<void>;
  query<E extends EntityName>(entity: E, query: IndexQuery): Promise<Page<EntityRecords[E]>>;
  getMeta(): Promise<SchemaMeta | undefined>;
  setMeta(meta: SchemaMeta): Promise<void>;
  /** True when this caller now holds the migration lock; it expires after ttlSeconds. */
  acquireLock(ttlSeconds: number): Promise<boolean>;
  releaseLock(): Promise<void>;
};

export type JiraIssue = {
  key: string;
  summary: string;
  isDone: boolean;
  isBlocked: boolean;
  storyPoints?: number;
  dueDate?: string;
  resolvedAt?: string;
};

export type JiraSearchResult = { issues: JiraIssue[]; truncated: boolean; pages: number };

export type JiraPort = {
  /** Issues behind one link (issue key, epic or JQL), bounded and paginated by the adapter. */
  searchLinkedIssues(link: Link['payload'], maxPages: number): Promise<JiraSearchResult>;
};

export type ConfluencePage = { title: string; text: string; truncated: boolean };

/** A report to publish; the adapter owns the page markup. */
export type ReportPage = {
  /** The award-letter page; the report becomes its child, in the same space. */
  parentPageId: string;
  title: string;
  narrative: string;
  pack: EvidencePack;
  /** True when some Jira work could not be loaded; the page says so. */
  incomplete: boolean;
};

export type ProjectPort = {
  /** Numeric id of a Jira project the user can see; undefined when there is none. */
  getProjectId(projectKey: string): Promise<string | undefined>;
};

export type ConfluencePort = {
  getPageText(pageId: string): Promise<ConfluencePage>;
};

export type PublisherPort = {
  createReportPage(page: ReportPage): Promise<{ id: string; url: string }>;
};

export type RelatedItem = {
  id: string;
  kind: (typeof RELATED_KINDS)[number];
  title: string;
  /** People have no page to open. */
  url?: string;
};

export type RelatedTarget = {
  /** Site id used to build the ARIs Teamwork Graph expects. */
  cloudId: string;
  /** The award-letter page, when the grant has one. */
  pageId?: string;
  /** Numeric Jira project ids. */
  projectIds: readonly string[];
};

export type GraphPort = {
  /** Partial results are returned with warnings; callers show them as possibly incomplete. */
  findRelated(target: RelatedTarget): Promise<{ items: RelatedItem[]; warnings: string[] }>;
};

export type ClockPort = { now(): Date };

export type IdPort = { newId(): string };
