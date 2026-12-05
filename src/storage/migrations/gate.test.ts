import { describe, expect, it, vi } from 'vitest';
import { createMigrationGate } from './gate';

describe('createMigrationGate', () => {
  it('runs once and shares the result across concurrent and later callers', async () => {
    const run = vi.fn(() => Promise.resolve());
    const gate = createMigrationGate();
    await Promise.all([gate(run), gate(run)]);
    await gate(run);
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('retries after a failure', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('boom')).mockResolvedValue(undefined);
    const gate = createMigrationGate();
    await expect(gate(run)).rejects.toThrow('boom');
    await gate(run);
    expect(run).toHaveBeenCalledTimes(2);
  });
});
