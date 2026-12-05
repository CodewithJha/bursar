import { describe, expect, it } from 'vitest';
import { formatDate, formatMoney, minorDigits, normaliseLocale, toMinor } from './format';

describe('format', () => {
  it('normalises locales and falls back to the default', () => {
    expect(normaliseLocale('en_GB')).toBe('en-GB');
    expect(normaliseLocale(undefined)).toBe('en-US');
  });

  it('formats a plain date without shifting the day', () => {
    expect(formatDate('2026-01-01', 'en-US')).toBe('Jan 1, 2026');
  });

  it.each([
    ['GBP', 2],
    ['JPY', 0],
    ['KWD', 3],
  ])('uses %s with %i minor digits', (currency, digits) => {
    expect(minorDigits(currency, 'en-US')).toBe(digits);
  });

  it('round-trips money through minor units', () => {
    expect(toMinor(1250.5, 'GBP', 'en-US')).toBe(125_050);
    expect(toMinor(500, 'JPY', 'en-US')).toBe(500);
    expect(formatMoney(125_050, 'GBP', 'en-GB')).toBe('£1,250.50');
  });
});
