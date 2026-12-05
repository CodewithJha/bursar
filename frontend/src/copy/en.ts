/** All user-facing text. Sentence case, plain and specific (docs/DESIGN.md section 10). */
export const copy = {
  appName: 'Bursar',
  shell: {
    railLabel: 'Grants',
    railHeading: 'Grants',
    detailLoading: 'Reading…',
  },
  errors: {
    unexpected: 'Something went wrong. Try again.',
    unavailable: 'Bursar could not reach its backend. Reload the page and try again.',
  },
} as const;
