import { describe, expect, it } from 'vitest';
import { AppError } from '../../config/errors';
import { ERROR_CODES } from '../../config/keys';
import { buildJql } from './jql';

describe('buildJql', () => {
  it.each([
    [{ type: 'issue', value: 'RLT-12' }, 'issuekey = "RLT-12"'],
    [{ type: 'epic', value: 'RLT-1' }, 'parent = "RLT-1"'],
    [
      { type: 'jql', value: 'project = RLT AND labels = grant' },
      '(project = RLT AND labels = grant)',
    ],
  ] as const)('builds %j', (link, expected) => {
    expect(buildJql(link)).toBe(expected);
  });

  it.each([
    { type: 'issue', value: 'RLT-1" OR project = X' },
    { type: 'epic', value: 'rlt-1' },
    { type: 'jql', value: 'x'.repeat(1001) },
  ] as const)('rejects %j with a field path', (link) => {
    expect(() => buildJql(link)).toThrow(
      expect.objectContaining({
        code: ERROR_CODES.validationFailed,
        fields: ['value'],
      }) as AppError,
    );
  });
});
