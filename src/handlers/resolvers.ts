import Resolver from '@forge/resolver';
import type { z } from 'zod';
import { PING_REPLY, RESOLVERS } from '../config/keys';
import { WARNINGS } from '../config/messages';
import { findRelatedRequestSchema, resolverRequests, type Envelope } from '../contracts';
import { createServices, type Services } from './container';
import { createEndpoint, guarded, type Handler } from './endpoint';
import { success } from './envelope';

type Requests = typeof resolverRequests;

/** Liveness check for the frontend; returns the standard success envelope. */
export function ping(): Envelope<string> {
  return { ok: true, data: PING_REPLY, warnings: [] };
}

const incompleteWarnings = (data: { truncated: boolean; unavailableLinks: number }): string[] => [
  ...(data.truncated ? [WARNINGS.jiraTruncated] : []),
  ...(data.unavailableLinks > 0 ? [WARNINGS.jiraLinkFailed] : []),
];

/** Wires each resolver: parse the payload, call one service, wrap the result in the envelope. */
export function createHandlers(build: () => Services): Record<string, Handler> {
  const bound = createEndpoint(build);
  const endpoint = <K extends keyof Requests>(
    name: K,
    run: (services: Services, input: z.infer<Requests[K]>) => Promise<Envelope<unknown>>,
  ): Handler =>
    bound(resolverRequests[name] as z.ZodType, (services, input) =>
      run(services, input as z.infer<Requests[K]>),
    );

  return {
    [RESOLVERS.ping]: () => Promise.resolve(ping()),
    [RESOLVERS.getPublicConfig]: guarded(() => {
      const { featureTwg, reportLeadDays } = build().config;
      return Promise.resolve(success({ featureTwg, reportLeadDays }));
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
    [RESOLVERS.closeGrant]: endpoint('closeGrant', async ({ grants }, { grantId }) =>
      success(await grants.closeGrant(grantId)),
    ),
    [RESOLVERS.reopenGrant]: endpoint('reopenGrant', async ({ grants }, { grantId }) =>
      success(await grants.reopenGrant(grantId)),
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
      return success(health, incompleteWarnings(health));
    }),
    [RESOLVERS.findRelatedContext]: bound(
      findRelatedRequestSchema,
      async ({ context }, { grantId, context: { cloudId } }) => {
        const { warnings, ...related } = await context.findRelated(grantId, cloudId);
        return success(related, warnings);
      },
    ),
    [RESOLVERS.buildReportPack]: endpoint('buildReportPack', async ({ reports }, input) => {
      const result = await reports.buildPack(input);
      return success(result, incompleteWarnings(result));
    }),
    [RESOLVERS.publishReport]: endpoint('publishReport', async ({ reports }, input) =>
      success(await reports.publish(input)),
    ),
    [RESOLVERS.loadSampleGrants]: endpoint('loadSampleGrants', async ({ sample }) =>
      success(await sample.loadSampleGrants()),
    ),
  };
}

const resolver = new Resolver();
for (const [name, handle] of Object.entries(createHandlers(createServices))) {
  resolver.define(name, ({ payload, context }) => handle({ ...payload, context }));
}

export const handler = resolver.getDefinitions();
