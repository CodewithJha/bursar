import { z } from 'zod';
import { DEFAULTS, ENV_VARS, JIRA_MAX_PAGE_SIZE, LOG_LEVELS } from './constants';
import { AppError } from './errors';
import { ERROR_CODES } from './keys';

const flag = (fallback: boolean): z.ZodType<boolean> =>
  z
    .enum(['true', 'false'])
    .default(fallback ? 'true' : 'false')
    .transform((value) => value === 'true');

const schema = z.object({
  logLevel: z.enum(LOG_LEVELS).default(DEFAULTS.logLevel),
  atRiskGap: z.coerce.number().min(0).max(1).default(DEFAULTS.atRiskGap),
  reportLeadDays: z.coerce.number().int().min(0).default(DEFAULTS.reportLeadDays),
  jiraPageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(JIRA_MAX_PAGE_SIZE)
    .default(DEFAULTS.jiraPageSize),
  jiraMaxPages: z.coerce.number().int().min(1).default(DEFAULTS.jiraMaxPages),
  jiraStoryPointsField: z.string().min(1).default(DEFAULTS.jiraStoryPointsField),
  progressByPoints: flag(DEFAULTS.progressByPoints),
  maxLetterChars: z.coerce.number().int().min(1).default(DEFAULTS.maxLetterChars),
  twgMaxPages: z.coerce.number().int().min(1).default(DEFAULTS.twgMaxPages),
  featureTwg: flag(DEFAULTS.featureTwg),
  featureScheduler: flag(DEFAULTS.featureScheduler),
  featureDemoSeed: flag(DEFAULTS.featureDemoSeed),
});

export type Config = z.infer<typeof schema>;

type EnvSource = Readonly<Record<string, string | undefined>>;

/** Reads and validates tunables; unset or empty variables take their default. Throws CONFIG_INVALID naming the variable. */
export function loadConfig(source: EnvSource = process.env): Config {
  const raw = Object.fromEntries(
    Object.entries(ENV_VARS).map(([key, name]) => [key, source[name] || undefined]),
  );
  const result = schema.safeParse(raw);
  if (result.success) return result.data;
  const names = [
    ...new Set(
      result.error.issues.map((issue) => ENV_VARS[issue.path[0] as keyof typeof ENV_VARS]),
    ),
  ];
  throw new AppError(
    ERROR_CODES.configInvalid,
    `Invalid environment variable: ${names.join(', ')}`,
    {
      fields: names,
      cause: result.error,
    },
  );
}
