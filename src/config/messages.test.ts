import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from './keys';
import { ERROR_MESSAGES } from './messages';

describe('ERROR_MESSAGES', () => {
  it('has a non-empty message for every error code', () => {
    for (const code of Object.values(ERROR_CODES)) expect(ERROR_MESSAGES[code]).not.toBe('');
  });
});
