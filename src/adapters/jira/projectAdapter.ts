import { z } from 'zod';
import { AppError, userError } from '../../config/errors';
import { ERROR_CODES } from '../../config/keys';
import type { Logger, ProjectPort } from '../../services/ports';
import { sendWithRetry, type HttpResponse, type Sleep } from '../http';

type Deps = {
  send: (projectKey: string) => Promise<HttpResponse>;
  logger: Logger;
  sleep: Sleep;
};

const projectSchema = z.object({ id: z.string() });

/** Resolves a project key to the numeric id that Teamwork Graph space ARIs need. */
export function createProjectAdapter({ send, logger, sleep }: Deps): ProjectPort {
  return {
    async getProjectId(projectKey) {
      try {
        const response = await sendWithRetry(() => send(projectKey), {
          sleep,
          logger,
          event: 'jira.project',
        });
        const parsed = projectSchema.safeParse(await response.json());
        if (!parsed.success) throw userError(ERROR_CODES.upstreamFailed, { cause: parsed.error });
        return parsed.data.id;
      } catch (error) {
        // A project the user cannot see (or that is gone) is simply not related context.
        if (error instanceof AppError && error.code === ERROR_CODES.notFound) return undefined;
        throw error;
      }
    },
  };
}
