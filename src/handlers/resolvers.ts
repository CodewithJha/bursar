import Resolver from '@forge/resolver';
import type { z } from 'zod';
import { DEFAULTS } from '../config/constants';
import { PING_REPLY, RESOLVERS } from '../config/keys';
import { WARNINGS } from '../config/messages';
import { resolverRequests, type Envelope } from '../contracts';
import { createLogger } from '../observability/logger';
import { createServices, type Services } from './container';
import { failure, success } from './envelope';

type Requests = typeof resolverRequests;
type Handler = (payload: unknown) => Promise<Envelope<unknown>>;

/** Liveness check for the frontend; returns the standard success envelope. */
export function ping(): Envelope<string> {
  return { ok: true, data: PING_REPLY, warnings: [] };
}

// Used only when an error escapes before a request-scoped logger exists.
const fallbackLogger = createLogger(DEFAULTS.logLevel, 'handler');

/** Wires each resolver: parse the payload, call one service, wrap the result in the envelope. */
export function createHandlers(build: () => Services): Record<string, Handler> {
  const guarded =
    (run: Handler): Handler =>
    async (payload) => {
      try {
        return await run(payload);
      } catch (error) {
        return failure(error, fallbackLogger);
      }
    };
  const endpoint = <K extends keyof Requests>(
    name: K,
    run: (services: Services, input: z.infer<Requests[K]>) => Promise<Envelope<unknown>>,
  ): Handler =>
    guarded(async (payload) => {
      const input = resolverRequests[name].parse(payload) as z.infer<Requests[K]>;
      const services = build();
      await services.ready();
      return run(services, input);
    });

  return {
    [RESOLVERS.ping]: () => Promise.resolve(ping()),
    [RESOLVERS.getPublicConfig]: guarded(() => {
      const { featureTwg, featureScheduler, featureDemoSeed } = build().config;
      return Promise.resolve(success({ featureTwg, featureScheduler, featureDemoSeed }));
    }),
    [RESOLVERS.listGrants]: endpoint('listGrants', async ({ grants }, input) => {
      const page = await grants.listGrants(input);
      return success(page, page.skipped > 0 ? [WARNINGS.skippedRecords] : []);
    }),
    [RESOLVERS.getGrant]: endpoint('getGrant', async ({ grants }, { grantId }) =>
      success(await grants.getGrant(grantId)),
    ),
    [RESOLVERS.saveGrant]: endpoint('saveGrant', async ({ grants }, input) =>
      success(await grants.saveGrant(input)),
    ),
    [RESOLVERS.activateGrant]: endpoint('activateGrant', async ({ grants }, { grantId }) =>
      success(await grants.activateGrant(grantId)),
    ),
    [RESOLVERS.saveObligation]: endpoint('saveObligation', async ({ obligations }, input) =>
      success(await obligations.saveObligation(input)),
    ),
    [RESOLVERS.linkWork]: endpoint('linkWork', async ({ links }, input) =>
      success(await links.linkWork(input)),
    ),
    [RESOLVERS.unlinkWork]: endpoint('unlinkWork', async ({ links }, { linkId }) => {
      await links.unlinkWork(linkId);
      return success(null);
    }),
    [RESOLVERS.getGrantStatus]: endpoint('getGrantStatus', async ({ status }, { grantId }) => {
      const health = await status.getGrantStatus(grantId);
      return success(health, [
        ...(health.truncated ? [WARNINGS.jiraTruncated] : []),
        ...(health.unavailableLinks > 0 ? [WARNINGS.jiraLinkFailed] : []),
      ]);
    }),
  };
}

const resolver = new Resolver();
for (const [name, handle] of Object.entries(createHandlers(createServices))) {
  resolver.define(name, ({ payload }) => handle(payload));
}

export const handler = resolver.getDefinitions();
