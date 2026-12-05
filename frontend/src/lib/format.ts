import { DEFAULT_LOCALE } from './constants';

/** Forge reports locales as en-US or en_US; Intl wants the hyphen form. */
export function normaliseLocale(locale: string | undefined): string {
  return locale ? locale.replace('_', '-') : DEFAULT_LOCALE;
}

/** Plain ISO dates carry no time zone, so they are formatted as UTC to avoid a day shift. */
export function formatDate(isoDate: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

/** Digits after the decimal point for a currency, from Intl rather than a hard-coded table. */
export function minorDigits(currency: string, locale: string): number {
  const { maximumFractionDigits } = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
  }).resolvedOptions();
  return maximumFractionDigits ?? 0;
}

const BASE = 10;
const ISO_DATE_CHARS = 10;

export function formatMoney(amountMinor: number, currency: string, locale: string): string {
  const major = amountMinor / BASE ** minorDigits(currency, locale);
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(major);
}

/** Converts what a person types (major units, such as 1250.50) to integer minor units. */
export function toMinor(major: number, currency: string, locale: string): number {
  return Math.round(major * BASE ** minorDigits(currency, locale));
}

/** Today's date in UTC as an ISO date, the same form the contracts use. */
export function todayIso(): string {
  return new Date().toISOString().slice(0, ISO_DATE_CHARS);
}

export function formatPercent(ratio: number, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
    ratio,
  );
}
