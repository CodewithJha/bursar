import { invoke } from '@forge/bridge';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, request } from './api';

vi.mock('@forge/bridge', () => ({ invoke: vi.fn() }));
const mockInvoke = vi.mocked(invoke);

const id = '3f2b8c1e-5a4d-4e7b-9c3a-1d2e3f4a5b6c';

describe('request', () => {
  beforeEach(() => {
    mockInvoke.mockReset();
  });

  it('returns data and warnings from a success envelope', async () => {
    mockInvoke.mockResolvedValue({
      ok: true,
      data: {
        featureTwg: true,
        featureScheduler: false,
        featureDemoSeed: false,
        reportLeadDays: 14,
      },
      warnings: ['careful'],
    });
    const result = await request('getPublicConfig');
    expect(result.data.featureTwg).toBe(true);
    expect(result.warnings).toEqual(['careful']);
    expect(mockInvoke).toHaveBeenCalledWith('getPublicConfig', undefined);
  });

  it('throws the server error with its code and fields', async () => {
    mockInvoke.mockResolvedValue({
      ok: false,
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Some of the input is not valid.',
        fields: ['title'],
      },
    });
    const error = await request('getGrant', { grantId: id }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'VALIDATION_FAILED', fields: ['title'] });
  });

  it('throws a generic error when the reply is not an envelope', async () => {
    mockInvoke.mockResolvedValue({ unexpected: true });
    await expect(request('listGrants', {})).rejects.toMatchObject({ code: 'INTERNAL' });
  });

  it('rejects a success whose data does not match the schema', async () => {
    mockInvoke.mockResolvedValue({ ok: true, data: { items: 'x' }, warnings: [] });
    await expect(request('listGrants', {})).rejects.toBeInstanceOf(ApiError);
  });
});
