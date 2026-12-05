/** All user-facing text. Sentence case, plain and specific (docs/DESIGN.md section 10). */
export const copy = {
  appName: 'Bursar',
  shell: {
    railLabel: 'Grants',
    railHeading: 'Grants',
    detailLoading: 'Reading…',
  },
  status: {
    on_track: 'On track',
    complete: 'Complete',
    at_risk: 'At risk',
    overdue: 'Overdue',
    unlinked: 'No linked work',
  },
  errors: {
    unexpected: 'Something went wrong. Try again.',
    unavailable: 'Bursar could not reach its backend. Reload the page and try again.',
  },
} as const;
