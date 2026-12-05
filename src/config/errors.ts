import type { ErrorCode } from './keys';
import { ERROR_MESSAGES } from './messages';

type AppErrorOptions = {
  retryable?: boolean;
  /** Field paths that failed validation, returned to the caller so it can retry. */
  fields?: readonly string[];
  cause?: unknown;
};

/** The only error type application code throws; handlers map it to the response envelope. */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly retryable: boolean;
  readonly fields: readonly string[];

  constructor(code: ErrorCode, message: string, options: AppErrorOptions = {}) {
    super(message, { cause: options.cause });
    this.name = 'AppError';
    this.code = code;
    this.retryable = options.retryable ?? false;
    this.fields = options.fields ?? [];
  }
}

/** AppError carrying the standard user-safe message for its code. */
export const userError = (code: ErrorCode, options?: AppErrorOptions): AppError =>
  new AppError(code, ERROR_MESSAGES[code], options);
