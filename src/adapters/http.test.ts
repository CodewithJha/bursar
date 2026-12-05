import { describe, expect, it } from 'vitest';
import { RETRY } from '../config/constants';
import { ERROR_CODES } from '../config/keys';
import { createLogger } from '../observability/logger';
import { httpResponse, queuedSender } from '../testing/fakes/http';
import { sendWithRetry, type HttpResponse } from './http';

const logger = createLogger('error', 'test', () => undefined);

type Outcome = {
  response?: HttpResponse;
  error?: unknown;
  delays: number[];
  attempts: number;
};

async function run(...queue: (HttpResponse | Error)[]): Promise<Outcome> {
  const { send, calls } = queuedSender(...queue);
  const delays: number[] = [];
  const sleep = (ms: number): Promise<void> => {
    delays.push(ms);
    return Promise.resolve();
  };
  const result: Pick<Outcome, 'response' | 'error'> = await sendWithRetry(() => send(), {
    sleep,
    logger,
    event: 'test',
  }).then(
    (response) => ({ response }),
    (error: unknown) => ({ error }),
  );
  return { ...result, delays, attempts: calls.length };
}

describe('sendWithRetry', () => {
  it('returns a successful response without retrying', async () => {
    const { response, attempts } = await run(httpResponse(200));
    expect(response?.status).toBe(200);
    expect(attempts).toBe(1);
  });

  it('honours Retry-After on 429, then succeeds', async () => {
    const { response, delays } = await run(
      httpResponse(429, {}, { 'Retry-After': '2' }),
      httpResponse(200),
    );
    expect(response?.ok).toBe(true);
    expect(delays).toEqual([2000]);
  });

  it('backs off exponentially on 5xx without Retry-After', async () => {
    const { delays } = await run(httpResponse(503), httpResponse(502), httpResponse(200));
    expect(delays).toEqual([RETRY.baseDelayMs, RETRY.baseDelayMs * 2]);
  });

  it('gives up after the attempt cap with a retryable error', async () => {
    const { error, attempts } = await run(httpResponse(429), httpResponse(429), httpResponse(429));
    expect(attempts).toBe(RETRY.maxAttempts);
    expect(error).toMatchObject({ code: ERROR_CODES.upstreamFailed, retryable: true });
  });

  it.each([403, 404])('maps %i to NOT_FOUND without retrying', async (status) => {
    const { error, attempts } = await run(httpResponse(status));
    expect(error).toMatchObject({ code: ERROR_CODES.notFound });
    expect(attempts).toBe(1);
  });

  it('does not retry other 4xx and marks them not retryable', async () => {
    const { error, attempts } = await run(httpResponse(400));
    expect(error).toMatchObject({ code: ERROR_CODES.upstreamFailed, retryable: false });
    expect(attempts).toBe(1);
  });

  it('wraps a network failure', async () => {
    const { error } = await run(new Error('socket hang up'));
    expect(error).toMatchObject({ code: ERROR_CODES.upstreamFailed, retryable: true });
  });
});
