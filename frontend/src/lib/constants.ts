/** UI tunables. */
export const LIST_LIMIT = 25;
/** Open covers drafts too, because new grants start as drafts. */
export const GRANT_FILTERS = { open: ['active', 'draft'], closed: ['closed'] } as const;
export type GrantFilter = keyof typeof GRANT_FILTERS;
export const DEFAULT_FILTER: GrantFilter = 'open';
/** Placeholder lines shown while the grant list and a grant's detail load. */
export const SKELETON_ROWS = { rail: 4, detail: 6 } as const;
export const DEFAULT_LOCALE = 'en-US';
/** Must equal the rovo:agent key and name in manifest.yml (checked by src/testing/manifest.test.ts). */
export const AGENT = { key: 'bursar-advisor', name: 'Bursar Advisor' } as const;
