import type { HttpResponse } from '../../adapters/http';

export function httpResponse(
  status: number,
  body: unknown = {},
  headers: Record<string, string> = {},
): HttpResponse {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (name) => headers[name] ?? null },
    json: () => Promise.resolve(body),
  };
}

/** Returns the queued responses in order; a queued Error is thrown like a network failure. */
export function queuedSender<A extends unknown[]>(
  ...queue: (HttpResponse | Error)[]
): { send: (...args: A) => Promise<HttpResponse>; calls: A[] } {
  const calls: A[] = [];
  return {
    calls,
    send: (...args) => {
      calls.push(args);
      const next = queue.shift();
      if (!next) return Promise.reject(new Error('no response queued'));
      return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
    },
  };
}

export const noSleep = (): Promise<void> => Promise.resolve();
