import { z } from 'zod';
import { CONFLUENCE_PAGE } from '../../config/constants';
import { AppError } from '../../config/errors';
import { ERROR_CODES } from '../../config/keys';
import { ERROR_MESSAGES } from '../../config/messages';
import type { Logger, PublisherPort } from '../../services/ports';
import { sendWithRetry, type HttpResponse, type Sleep } from '../http';
import { buildReportBody } from './pageBuilder';

/** Body of POST /wiki/api/v2/pages. */
export type CreatePageBody = {
  spaceId: string;
  status: typeof CONFLUENCE_PAGE.status;
  title: string;
  parentId: string;
  body: { representation: typeof CONFLUENCE_PAGE.representation; value: string };
};

type Deps = {
  /** Reads the parent page as the current user (the same call the letter reader uses). */
  readPage: (pageId: string) => Promise<HttpResponse>;
  /** Creates a page as the current user. */
  createPage: (body: CreatePageBody) => Promise<HttpResponse>;
  logger: Logger;
  sleep: Sleep;
};

const parentSchema = z.object({ spaceId: z.string().min(1) });
const createdSchema = z.object({
  id: z.string().min(1),
  _links: z.object({ base: z.url(), webui: z.string() }),
});

const unexpectedReply = (cause: unknown): AppError =>
  new AppError(ERROR_CODES.upstreamFailed, ERROR_MESSAGES[ERROR_CODES.upstreamFailed], { cause });

/** Publishes a report as a child of the award-letter page, in that page's space. */
export function createReportPublisher({
  readPage,
  createPage,
  logger,
  sleep,
}: Deps): PublisherPort {
  const retry = (event: string) => ({ sleep, logger, event });
  return {
    async createReportPage(page) {
      const parent = parentSchema.safeParse(
        await (
          await sendWithRetry(() => readPage(page.parentPageId), retry('confluence.parent'))
        ).json(),
      );
      if (!parent.success) throw unexpectedReply(parent.error);
      const body: CreatePageBody = {
        spaceId: parent.data.spaceId,
        status: CONFLUENCE_PAGE.status,
        title: page.title,
        parentId: page.parentPageId,
        body: { representation: CONFLUENCE_PAGE.representation, value: buildReportBody(page) },
      };
      const created = createdSchema.safeParse(
        await (
          await sendWithRetry(() => createPage(body), {
            ...retry('confluence.create'),
            retryServerErrors: false,
          })
        ).json(),
      );
      if (!created.success) throw unexpectedReply(created.error);
      logger.info('confluence.page.created', { pageId: created.data.id });
      return { id: created.data.id, url: created.data._links.base + created.data._links.webui };
    },
  };
}
