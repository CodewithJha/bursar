import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../../config/keys';
import { httpResponse, noSleep, queuedSender } from '../../testing/fakes/http';
import { silentLogger } from '../../testing/fakes/ports';
import { createProjectAdapter } from './projectAdapter';

const setup = (...queue: Parameters<typeof queuedSender<[string]>>) => {
  const sender = queuedSender<[string]>(...queue);
  return {
    adapter: createProjectAdapter({ send: sender.send, logger: silentLogger, sleep: noSleep }),
    calls: sender.calls,
  };
};

describe('createProjectAdapter', () => {
  it('returns the numeric project id', async () => {
    const { adapter, calls } = setup(httpResponse(200, { id: '10001', key: 'RLT' }));
    expect(await adapter.getProjectId('RLT')).toBe('10001');
    expect(calls).toEqual([['RLT']]);
  });

  it('returns undefined for a project the user cannot see', async () => {
    const { adapter } = setup(httpResponse(404));
    expect(await adapter.getProjectId('RLT')).toBeUndefined();
  });

  it('throws UPSTREAM_FAILED on an unusable body', async () => {
    const { adapter } = setup(httpResponse(200, { key: 'RLT' }));
    await expect(adapter.getProjectId('RLT')).rejects.toMatchObject({
      code: ERROR_CODES.upstreamFailed,
    });
  });
});
