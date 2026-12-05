import api, { route } from '@forge/api';
import type { HttpResponse } from '../http';
import type { JiraSearchBody } from './jiraAdapter';

/** Runs a JQL search as the current user (never as the app). */
export function forgeJiraSearch(body: JiraSearchBody): Promise<HttpResponse> {
  return api.asUser().requestJira(route`/rest/api/3/search/jql`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
}
