import { loadConfig, type Config } from '../config/env';
import { createConfluenceAdapter } from '../adapters/confluence/confluenceAdapter';
import { forgeConfluenceCreate, forgeConfluencePage } from '../adapters/confluence/forgePage';
import { forgeJiraSearch } from '../adapters/jira/forgeSearch';
import { createReportPublisher } from '../adapters/confluence/reportPublisher';
import { createJiraAdapter } from '../adapters/jira/jiraAdapter';
import { createKvsStorage } from '../adapters/storage/kvsStorage';
import { createLogger, type Logger } from '../observability/logger';
import { createGrantService, type GrantService } from '../services/grantService';
import { createLetterService, type LetterService } from '../services/letterService';
import { createLinkService, type LinkService } from '../services/linkService';
import { createObligationService, type ObligationService } from '../services/obligationService';
import { createMigrationGate } from '../storage/migrations/gate';
import { MIGRATIONS, runMigrations } from '../storage/migrations';
import { createReportService, type ReportService } from '../services/reportService';
import { createStatusService, type StatusService } from '../services/statusService';

export type Services = {
  config: Config;
  logger: Logger;
  grants: GrantService;
  obligations: ObligationService;
  links: LinkService;
  letters: LetterService;
  status: StatusService;
  reports: ReportService;
  /** Resolves once stored data is migrated; runs the migrations on the first call per invocation context. */
  ready: () => Promise<void>;
};

const migrated = createMigrationGate();

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

/** Composition root: builds adapters and services once per invocation. Throws CONFIG_INVALID on bad env. */
export function createServices(): Services {
  const config = loadConfig();
  const ids = { newId: (): string => crypto.randomUUID() };
  const clock = { now: (): Date => new Date() };
  const logger = createLogger(config.logLevel, ids.newId());
  const storage = createKvsStorage(logger);
  const jira = createJiraAdapter({ send: forgeJiraSearch, config, logger, sleep });
  const confluence = createConfluenceAdapter({ send: forgeConfluencePage, config, logger, sleep });
  const publisher = createReportPublisher({
    readPage: forgeConfluencePage,
    createPage: forgeConfluenceCreate,
    logger,
    sleep,
  });
  const deps = { storage, clock, ids, logger };
  return {
    config,
    logger,
    grants: createGrantService(deps),
    obligations: createObligationService(deps),
    links: createLinkService(deps),
    letters: createLetterService({ confluence, logger }),
    status: createStatusService({ storage, jira, clock, config }),
    reports: createReportService({ ...deps, jira, publisher, config }),
    ready: () =>
      migrated(() => runMigrations({ store: storage, clock, logger, migrations: MIGRATIONS })),
  };
}
