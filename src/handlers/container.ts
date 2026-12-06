import { loadConfig, type Config } from '../config/env';
import { createConfluenceAdapter } from '../adapters/confluence/confluenceAdapter';
import { forgeConfluenceCreate, forgeConfluencePage } from '../adapters/confluence/forgePage';
import { forgeJiraSearch } from '../adapters/jira/forgeSearch';
import { createReportPublisher } from '../adapters/confluence/reportPublisher';
import { forgeJiraProject } from '../adapters/jira/forgeProject';
import { createJiraAdapter } from '../adapters/jira/jiraAdapter';
import { createProjectAdapter } from '../adapters/jira/projectAdapter';
import { createKvsStorage } from '../adapters/storage/kvsStorage';
import { forgeGraphQuery } from '../adapters/twg/forgeGraph';
import { createTwgAdapter } from '../adapters/twg/twgAdapter';
import { createLogger, type Logger } from '../observability/logger';
import { createContextService, type ContextService } from '../services/contextService';
import { createGrantService, type GrantService } from '../services/grantService';
import { createLetterService, type LetterService } from '../services/letterService';
import { createLinkService, type LinkService } from '../services/linkService';
import { createObligationService, type ObligationService } from '../services/obligationService';
import { createMigrationGate } from '../storage/migrations/gate';
import { MIGRATIONS, runMigrations } from '../storage/migrations';
import { createReportService, type ReportService } from '../services/reportService';
import { createSampleService, type SampleService } from '../services/sampleService';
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
  context: ContextService;
  sample: SampleService;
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
  const graph = createTwgAdapter({ send: forgeGraphQuery, config, logger, sleep });
  const projects = createProjectAdapter({ send: forgeJiraProject, logger, sleep });
  const deps = { storage, clock, ids, logger };
  const status = createStatusService({ storage, jira, clock, config });
  return {
    config,
    logger,
    grants: createGrantService(deps),
    obligations: createObligationService(deps),
    links: createLinkService(deps),
    letters: createLetterService({ confluence, logger }),
    status,
    reports: createReportService({ ...deps, jira, publisher, config }),
    context: createContextService({ storage, graph, projects, config, logger }),
    sample: createSampleService({ ...deps, status }),
    ready: () =>
      migrated(() => runMigrations({ store: storage, clock, logger, migrations: MIGRATIONS })),
  };
}
