import { describe, expect, it, vi } from 'vitest';
import { createLogger, type LogLevel } from './logger';

function capture(level: LogLevel): { lines: unknown[]; log: ReturnType<typeof createLogger> } {
  const lines: unknown[] = [];
  const log = createLogger(level, 'corr-1', (line) => lines.push(JSON.parse(line)));
  return { lines, log };
}

describe('createLogger', () => {
  it('writes one JSON line with level, event, correlation id and fields', () => {
    const { lines, log } = capture('info');
    log.info('jira.search.page', { page: 2 });
    expect(lines).toEqual([
      { page: 2, level: 'info', event: 'jira.search.page', correlationId: 'corr-1' },
    ]);
  });

  it('drops entries below the configured level', () => {
    const { lines, log } = capture('warn');
    log.debug('a');
    log.info('b');
    log.warn('c');
    log.error('d');
    expect(lines.map((line) => (line as { event: string }).event)).toEqual(['c', 'd']);
  });

  it('keeps reserved keys from being overridden by fields', () => {
    const { lines, log } = capture('debug');
    log.debug('real', { event: 'fake', correlationId: 'fake' });
    expect(lines).toEqual([{ level: 'debug', event: 'real', correlationId: 'corr-1' }]);
  });

  it('writes to the console by default', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    createLogger('info', 'c').info('x');
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});
