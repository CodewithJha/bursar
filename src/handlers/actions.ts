import { ACTIONS } from '../config/keys';
import { WARNINGS } from '../config/messages';
import { awardLetterRequestSchema, saveGrantDraftInputSchema } from '../contracts';
import { createEndpoint, type Handler } from './endpoint';
import { success } from './envelope';
import { createHandlers } from './resolvers';
import { createServices, type Services } from './container';

/**
 * Rovo actions. Inputs are model-generated, so they only choose what to read or draft;
 * who may do it comes from asUser() in the adapters. Reads reuse the resolver handlers,
 * which already drop the extra `context` the platform adds to the payload.
 */
export function createActions(build: () => Services): Record<keyof typeof ACTIONS, Handler> {
  const endpoint = createEndpoint(build);
  const resolvers = createHandlers(build);
  return {
    getAwardLetterText: endpoint(awardLetterRequestSchema, async ({ letters }, { pageId }) => {
      const page = await letters.getAwardLetter(pageId);
      return success(page, page.truncated ? [WARNINGS.letterTruncated] : []);
    }),
    saveGrantDraft: endpoint(saveGrantDraftInputSchema, async ({ grants }, { grantJson }) =>
      success(await grants.saveGrantDraft(grantJson)),
    ),
    listGrants: resolvers['listGrants'] as Handler,
    getGrantStatus: resolvers['getGrantStatus'] as Handler,
    buildReportPack: resolvers['buildReportPack'] as Handler,
    findRelatedContext: resolvers['findRelatedContext'] as Handler,
    publishReport: resolvers['publishReport'] as Handler,
  };
}

export const {
  getAwardLetterText,
  saveGrantDraft,
  listGrants,
  getGrantStatus,
  buildReportPack,
  findRelatedContext,
  publishReport,
} = createActions(createServices);
