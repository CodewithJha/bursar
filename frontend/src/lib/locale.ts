import { view } from '@forge/bridge';
import { createContext, useContext } from 'react';
import { DEFAULT_LOCALE } from './constants';
import { normaliseLocale } from './format';

export const LocaleContext = createContext(DEFAULT_LOCALE);
export const useLocale = (): string => useContext(LocaleContext);

/** The viewer's locale from Jira; the default outside Jira. */
export async function loadLocale(): Promise<string> {
  try {
    return normaliseLocale((await view.getContext()).locale);
  } catch {
    return DEFAULT_LOCALE;
  }
}
