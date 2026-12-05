import { view } from '@forge/bridge';

export type Scheme = 'light' | 'dark';

const SCHEME_ATTRIBUTE = 'data-scheme';
/** Attribute `view.theme.enable()` keeps in sync with Jira's theme switcher. */
const JIRA_MODE_ATTRIBUTE = 'data-color-mode';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Jira's explicit light or dark wins; 'auto' or a missing value follows the operating system. */
export function resolveScheme(mode: string | null | undefined, systemDark: boolean): Scheme {
  if (mode === 'light' || mode === 'dark') return mode;
  return systemDark ? 'dark' : 'light';
}

function apply(mode: string | null | undefined): void {
  const scheme = resolveScheme(mode, window.matchMedia(DARK_QUERY).matches);
  document.documentElement.setAttribute(SCHEME_ATTRIBUTE, scheme);
}

/** Sets the scheme from Jira, then follows later switches. Outside Jira it follows the system. */
export async function initTheme(): Promise<void> {
  const root = document.documentElement;
  try {
    const { theme } = await view.getContext();
    apply(theme?.colorMode);
    await view.theme.enable();
    new MutationObserver(() => {
      apply(root.getAttribute(JIRA_MODE_ATTRIBUTE));
    }).observe(root, { attributes: true, attributeFilter: [JIRA_MODE_ATTRIBUTE] });
  } catch {
    apply(undefined);
    window.matchMedia(DARK_QUERY).addEventListener('change', () => {
      apply(undefined);
    });
  }
}
