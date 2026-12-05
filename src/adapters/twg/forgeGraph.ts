import api from '@forge/api';
import type { HttpResponse } from '../http';

/** Runs one curated Teamwork Graph query as the current user (never as the app). */
export function forgeGraphQuery(
  query: string,
  variables: Record<string, unknown>,
): Promise<HttpResponse> {
  return api.asUser().requestTeamworkGraph(query, variables);
}
