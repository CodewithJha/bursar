import { describe, expect, it } from 'vitest';
import { DEFAULTS, ENV_VARS } from './constants';
import { loadConfig } from './env';
import { AppError } from './errors';
import { ERROR_CODES } from './keys';

function failure(source: Record<string, string>): AppError {
  try {
    loadConfig(source);
  } catch (error) {
    if (error instanceof AppError) return error;
  }
  throw new Error('expected loadConfig to throw AppError');
}

describe('loadConfig', () => {
  it('uses the defaults when nothing is set', () => {
    expect(loadConfig({})).toEqual(DEFAULTS);
  });

  it('counts issues by default, not story points', () => {
    expect(loadConfig({}).progressByPoints).toBe(false);
  });

  it('treats empty values as unset', () => {
    expect(loadConfig({ [ENV_VARS.logLevel]: '' }).logLevel).toBe(DEFAULTS.logLevel);
  });

  it('parses overrides', () => {
    const config = loadConfig({
      [ENV_VARS.logLevel]: 'debug',
      [ENV_VARS.atRiskGap]: '0.3',
      [ENV_VARS.jiraMaxPages]: '2',
      [ENV_VARS.twgMaxPages]: '3',
      [ENV_VARS.featureTwg]: 'false',
      [ENV_VARS.featureDemoSeed]: 'true',
      [ENV_VARS.progressByPoints]: 'true',
    });
    expect(config).toMatchObject({
      logLevel: 'debug',
      atRiskGap: 0.3,
      jiraMaxPages: 2,
      twgMaxPages: 3,
      featureTwg: false,
      featureDemoSeed: true,
      progressByPoints: true,
    });
  });

  it.each([
    [ENV_VARS.logLevel, 'verbose'],
    [ENV_VARS.atRiskGap, '1.5'],
    [ENV_VARS.atRiskGap, 'abc'],
    [ENV_VARS.reportLeadDays, '-1'],
    [ENV_VARS.jiraPageSize, '101'],
    [ENV_VARS.jiraMaxPages, '0'],
    [ENV_VARS.maxLetterChars, '1.5'],
    [ENV_VARS.twgMaxPages, '0'],
    [ENV_VARS.featureTwg, 'yes'],
  ])('rejects %s=%s and names the variable', (name, value) => {
    const error = failure({ [name]: value });
    expect(error).toMatchObject({ code: ERROR_CODES.configInvalid, fields: [name] });
    expect(error.message).toContain(name);
  });

  it('names every invalid variable once', () => {
    const error = failure({ [ENV_VARS.logLevel]: 'x', [ENV_VARS.jiraMaxPages]: '0' });
    expect(error.fields).toEqual([ENV_VARS.logLevel, ENV_VARS.jiraMaxPages]);
  });
});
