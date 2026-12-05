import { describe, expect, it } from 'vitest';
import { NO_REPORT_DUE } from '../config/constants';
import { daysBetween, daysToNext, elapsedRatio } from './schedule';

describe('daysBetween', () => {
  it.each([
    ['2026-01-01', '2026-01-01', 0],
    ['2026-02-27', '2026-03-02', 3],
    ['2028-02-28', '2028-03-01', 2],
    ['2026-01-10', '2026-01-08', -2],
  ])('%s to %s is %i', (from, to, expected) => {
    expect(daysBetween(from, to)).toBe(expected);
  });
});

describe('daysToNext', () => {
  const today = '2026-06-10';
  it.each([
    ['no reports', [], null],
    ['only the no-report sentinel', [NO_REPORT_DUE], null],
    ['only past reports', ['2026-06-09', '2026-01-01'], null],
    ['due today', ['2026-06-10'], 0],
    ['earliest upcoming of an unsorted list', ['2026-09-30', '2026-06-20', '2026-06-01'], 10],
    ['sentinel ignored beside a real date', [NO_REPORT_DUE, '2026-07-10'], 30],
  ])('%s', (_name, dates, expected) => {
    expect(daysToNext(dates, today)).toBe(expected);
  });
});

describe('elapsedRatio', () => {
  it.each([
    ['today before start', '2026-01-01', '2026-01-11', '2025-12-25', 0],
    ['today is start', '2026-01-01', '2026-01-11', '2026-01-01', 0],
    ['halfway', '2026-01-01', '2026-01-11', '2026-01-06', 0.5],
    ['today is due', '2026-01-01', '2026-01-11', '2026-01-11', 1],
    ['today after due', '2026-01-01', '2026-01-11', '2026-02-01', 1],
    ['zero-length period before it', '2026-01-11', '2026-01-11', '2026-01-10', 0],
    ['zero-length period on it', '2026-01-11', '2026-01-11', '2026-01-11', 1],
    ['inverted period with today past due', '2026-01-11', '2026-01-01', '2026-01-05', 1],
    ['inverted period with today before due', '2026-01-11', '2026-01-05', '2026-01-01', 0],
  ])('%s', (_name, start, due, today, expected) => {
    expect(elapsedRatio(start, due, today)).toBe(expected);
  });

  it('is deterministic', () => {
    expect(elapsedRatio('2026-01-01', '2026-12-31', '2026-05-05')).toBe(
      elapsedRatio('2026-01-01', '2026-12-31', '2026-05-05'),
    );
  });
});
