import { loadConfig, type Config } from '../config/env';
import { forgeJiraSearch } from '../adapters/jira/forgeSearch';
import { createJiraAdapter } from '../adapters/jira/jiraAdapter';
import { createKvsStorage } from '../adapters/storage/kvsStorage';
import { createLogger, type Logger } from '../observability/logger';
import { createGrantService, type GrantService } from '../services/grantService';
import { createLinkService, type LinkService } from '../services/linkService';
import { createObligationService, type ObligationService } from '../services/obligationService';
import { createStatusService, type StatusService } from '../services/statusService';

export type Services = {
  config: Config;
  logger: Logger;
  grants: GrantService;
  obligations: ObligationService;
  links: LinkService;
  status: StatusService;
};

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
  const deps = { storage, clock, ids, logger };
  return {
    config,
    logger,
    grants: createGrantService(deps),
    obligations: createObligationService(deps),
    links: createLinkService(deps),
    status: createStatusService({ storage, jira, clock, config }),
  };
}
