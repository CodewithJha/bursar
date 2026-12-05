import { describe, expect, it } from 'vitest';
import { AppError } from './errors';
import { ERROR_CODES } from './keys';

describe('AppError', () => {
  it('defaults to non-retryable with no fields', () => {
    const error = new AppError(ERROR_CODES.internal, 'boom');
    expect(error).toMatchObject({ code: 'INTERNAL', retryable: false, fields: [] });
    expect(error).toBeInstanceOf(Error);
  });

  it('carries options', () => {
    const cause = new Error('root');
    const error = new AppError(ERROR_CODES.validationFailed, 'bad', {
      retryable: true,
      fields: ['title'],
      cause,
    });
    expect(error).toMatchObject({ retryable: true, fields: ['title'], cause });
  });
});
