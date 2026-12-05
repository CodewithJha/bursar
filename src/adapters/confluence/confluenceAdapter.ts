import { z } from 'zod';
import type { Config } from '../../config/env';
import { AppError } from '../../config/errors';
import { ERROR_CODES } from '../../config/keys';
import { ERROR_MESSAGES } from '../../config/messages';
import type { ConfluencePort, Logger } from '../../services/ports';
import { sendWithRetry, type HttpResponse, type Sleep } from '../http';
import { storageToText } from './storageText';

type Deps = {
  /** GETs /wiki/api/v2/pages/{id}?body-format=storage as the current user. */
  send: (pageId: string) => Promise<HttpResponse>;
  config: Pick<Config, 'maxLetterChars'>;
  logger: Logger;
  sleep: Sleep;
};

const pageSchema = z.object({
  title: z.string(),
  body: z.object({ storage: z.object({ value: z.string() }) }),
});

/** Confluence implementation of ConfluencePort: reads one page as text, capped at maxLetterChars. */
export function createConfluenceAdapter({ send, config, logger, sleep }: Deps): ConfluencePort {
  return {
    async getPageText(pageId) {
      const response = await sendWithRetry(() => send(pageId), {
        sleep,
        logger,
        event: 'confluence.page',
      });
      const parsed = pageSchema.safeParse(await response.json());
      if (!parsed.success) {
        throw new AppError(ERROR_CODES.upstreamFailed, ERROR_MESSAGES[ERROR_CODES.upstreamFailed], {
          cause: parsed.error,
        });
      }
      const text = storageToText(parsed.data.body.storage.value);
      const truncated = text.length > config.maxLetterChars;
      logger.debug('confluence.page.read', { pageId, chars: text.length, truncated });
      return {
        title: parsed.data.title,
        text: truncated ? text.slice(0, config.maxLetterChars) : text,
        truncated,
      };
    },
  };
}
