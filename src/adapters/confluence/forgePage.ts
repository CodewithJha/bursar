import api, { route } from '@forge/api';
import type { HttpResponse } from '../http';

/** Reads a page body in storage format as the current user (never as the app). */
export function forgeConfluencePage(pageId: string): Promise<HttpResponse> {
  return api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`, {
    headers: { Accept: 'application/json' },
  });
}
