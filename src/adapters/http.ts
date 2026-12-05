import { HTTP_STATUS, MS_PER_SECOND, RETRY } from '../config/constants';
import { AppError } from '../config/errors';
import { ERROR_CODES } from '../config/keys';
import { ERROR_MESSAGES } from '../config/messages';
import type { Logger } from '../observability/logger';

/** The slice of a Forge product response the adapters rely on. */
export type HttpResponse = {
  ok: boolean;
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
};

export type Sleep = (ms: number) => Promise<void>;

type RetryOptions = {
  sleep: Sleep;
  logger: Logger;
  event: string;
  /** Set false for non-idempotent writes: a 5xx may mean the work was done, so only 429 is retried. */
  retryServerErrors?: boolean;
};

const RETRY_AFTER_HEADER = 'Retry-After';

const isRetryable = (status: number, retryServerErrors = true): boolean =>
  status === HTTP_STATUS.tooManyRequests ||
  (retryServerErrors && status >= HTTP_STATUS.serverError);

function delayFor(response: HttpResponse, attempt: number): number {
  const seconds = Number(response.headers.get(RETRY_AFTER_HEADER));
  const wanted = Number.isFinite(seconds) && seconds > 0 ? seconds * MS_PER_SECOND : undefined;
  return Math.min(wanted ?? RETRY.baseDelayMs * 2 ** attempt, RETRY.maxDelayMs);
}

const upstreamFailed = (options: { retryable?: boolean; cause?: unknown } = {}): AppError =>
  new AppError(ERROR_CODES.upstreamFailed, ERROR_MESSAGES[ERROR_CODES.upstreamFailed], options);

/**
 * Sends a request, retrying 429 and 5xx a bounded number of times.
 * Throws NOT_FOUND for 403 and 404 (the user cannot see it) and UPSTREAM_FAILED otherwise.
 */
export async function sendWithRetry(
  send: () => Promise<HttpResponse>,
  { sleep, logger, event, retryServerErrors }: RetryOptions,
): Promise<HttpResponse> {
  for (let attempt = 0; ; attempt += 1) {
    let response: HttpResponse;
    try {
      response = await send();
    } catch (cause) {
      throw upstreamFailed({ retryable: true, cause });
    }
    if (response.ok) return response;
    const { status } = response;
    if (isRetryable(status, retryServerErrors) && attempt + 1 < RETRY.maxAttempts) {
      logger.warn(`${event}.retry`, { status, attempt });
      await sleep(delayFor(response, attempt));
      continue;
    }
    logger.warn(`${event}.failed`, { status });
    if (status === HTTP_STATUS.notFound || status === HTTP_STATUS.forbidden) {
      throw new AppError(ERROR_CODES.notFound, ERROR_MESSAGES[ERROR_CODES.notFound]);
    }
    throw upstreamFailed({ retryable: isRetryable(status, retryServerErrors) });
  }
}
