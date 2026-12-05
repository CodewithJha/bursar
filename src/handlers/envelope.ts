import { ZodError } from 'zod';
import { AppError } from '../config/errors';
import { ERROR_CODES } from '../config/keys';
import { ERROR_MESSAGES } from '../config/messages';
import type { Envelope } from '../contracts';
import type { Logger } from '../observability/logger';

export const success = <T>(data: T, warnings: string[] = []): Envelope<T> => ({
  ok: true,
  data,
  warnings,
});

/** Turns any thrown value into the error envelope; only AppError details reach the caller. */
export function failure(error: unknown, logger: Logger): Envelope<never> {
  if (error instanceof ZodError) {
    return failure(
      new AppError(ERROR_CODES.validationFailed, ERROR_MESSAGES[ERROR_CODES.validationFailed], {
        fields: error.issues.map((issue) => issue.path.join('.')),
      }),
      logger,
    );
  }
  if (error instanceof AppError) {
    logger.warn('handler.failed', { code: error.code, retryable: error.retryable });
    return {
      ok: false,
      error: { code: error.code, message: error.message, fields: [...error.fields] },
    };
  }
  logger.error('handler.unexpected', { name: error instanceof Error ? error.name : typeof error });
  return {
    ok: false,
    error: {
      code: ERROR_CODES.internal,
      message: ERROR_MESSAGES[ERROR_CODES.internal],
      fields: [],
    },
  };
}
