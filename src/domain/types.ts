/** ISO calendar date (YYYY-MM-DD). */
export type IsoDate = string;

/** One Jira issue reduced to what the domain needs; adapters map into this. */
export interface WorkItem {
  key: string;
  summary: string;
  done: boolean;
  points?: number;
  blocked: boolean;
  overdue: boolean;
  completedOn?: IsoDate;
}
