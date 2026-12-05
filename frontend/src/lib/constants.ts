/** UI tunables. */
export const LIST_LIMIT = 25;
/** Open covers drafts too, because new grants start as drafts. */
export const GRANT_FILTERS = { open: ['active', 'draft'], closed: ['closed'] } as const;
export type GrantFilter = keyof typeof GRANT_FILTERS;
export const DEFAULT_FILTER: GrantFilter = 'open';
export const DEFAULT_LOCALE = 'en-US';
