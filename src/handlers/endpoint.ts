import type { z } from 'zod';
import { DEFAULTS } from '../config/constants';
import type { Envelope } from '../contracts';
import { createLogger } from '../observability/logger';
import type { Services } from './container';
import { failure } from './envelope';

export type Handler = (payload: unknown) => Promise<Envelope<unknown>>;

// Used only when an error escapes before a request-scoped logger exists.
const fallbackLogger = createLogger(DEFAULTS.logLevel, 'handler');

/** Turns anything thrown by `run` into the error envelope. */
export const guarded =
  (run: Handler): Handler =>
  async (payload) => {
    try {
      return await run(payload);
    } catch (error) {
      return failure(error, fallbackLogger);
    }
  };

/** Binds the shared handler shape: parse the payload, wait for migrations, call one service. */
export const createEndpoint =
  (build: () => Services) =>
  <S extends z.ZodType>(
    schema: S,
    run: (services: Services, input: z.infer<S>) => Promise<Envelope<unknown>>,
  ): Handler =>
    guarded(async (payload) => {
      const input = schema.parse(payload);
      const services = build();
      await services.ready();
      return run(services, input);
    });
