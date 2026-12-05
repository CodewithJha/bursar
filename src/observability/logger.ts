import { LOG_LEVELS } from '../config/constants';

export type LogLevel = (typeof LOG_LEVELS)[number];
export type LogFields = Readonly<Record<string, unknown>>;
export type LogSink = (line: string) => void;

export type Logger = Readonly<Record<LogLevel, (event: string, fields?: LogFields) => void>>;

// Forge captures console output as function logs; this is the only sanctioned call site.
const consoleSink: LogSink = (line) => {
  // eslint-disable-next-line no-console
  console.log(line);
};

/**
 * Structured JSON logger: one line per event, dropped below `level`.
 * Callers pass ids and counts only, never award-letter text, report text or tokens.
 */
export function createLogger(
  level: LogLevel,
  correlationId: string,
  sink: LogSink = consoleSink,
): Logger {
  const threshold = LOG_LEVELS.indexOf(level);
  const at =
    (entryLevel: LogLevel): Logger[LogLevel] =>
    (event, fields = {}) => {
      if (LOG_LEVELS.indexOf(entryLevel) < threshold) return;
      sink(JSON.stringify({ ...fields, level: entryLevel, event, correlationId }));
    };
  return {
    debug: at('debug'),
    info: at('info'),
    warn: at('warn'),
    error: at('error'),
  };
}
