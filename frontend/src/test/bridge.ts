import { invoke } from '@forge/bridge';
import { vi } from 'vitest';

type Handler = (payload: unknown) => unknown;

export const ok = (data: unknown, warnings: string[] = []): unknown => ({
  ok: true,
  data,
  warnings,
});

export const fail = (code: string, message: string, fields: string[] = []): unknown => ({
  ok: false,
  error: { code, message, fields },
});

/** Answers each resolver from `handlers`; an unknown resolver gets an error envelope. Needs vi.mock('@forge/bridge'). */
export function mockResolvers(handlers: Record<string, Handler>): void {
  vi.mocked(invoke).mockImplementation((name: string, payload?: unknown) =>
    Promise.resolve(handlers[name]?.(payload) ?? fail('INTERNAL', 'no handler')),
  );
}
