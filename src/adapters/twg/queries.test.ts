import { describe, expect, it } from 'vitest';
import { TWG_OPERATION_NAME, TWG_OPERATION_NAME_MAX } from '../../config/constants';
import { TWG_QUERIES } from './queries';

describe('TWG_QUERIES', () => {
  it.each(Object.entries(TWG_QUERIES))(
    '%s names its operation [company]_[operation] as the platform requires',
    (_name, { document }) => {
      const operation = /^query (\w+)/.exec(document)?.[1] ?? '';
      expect(operation).toMatch(TWG_OPERATION_NAME);
      expect(operation.length).toBeLessThanOrEqual(TWG_OPERATION_NAME_MAX);
    },
  );
});
