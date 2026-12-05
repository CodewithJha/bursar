import api, { route } from '@forge/api';
import type { HttpResponse } from '../http';

/** Reads one project as the current user (never as the app). */
export function forgeJiraProject(projectKey: string): Promise<HttpResponse> {
  return api.asUser().requestJira(route`/rest/api/3/project/${projectKey}`, {
    headers: { Accept: 'application/json' },
  });
}
