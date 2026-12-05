import { describe, expect, it } from 'vitest';
import { DEFAULTS } from '../../config/constants';
import { ERROR_CODES } from '../../config/keys';
import { createLogger } from '../../observability/logger';
import { httpResponse, noSleep, queuedSender } from '../../testing/fakes/http';
import { AWARD_LETTER_STORAGE, confluencePage } from '../../testing/fixtures/confluence';
import { createConfluenceAdapter } from './confluenceAdapter';
import { storageToText } from './storageText';

const logger = createLogger('error', 'test', () => undefined);

function setup(maxLetterChars: number, ...queue: Parameters<typeof queuedSender<[string]>>) {
  const sender = queuedSender<[string]>(...queue);
  const adapter = createConfluenceAdapter({
    send: sender.send,
    config: { maxLetterChars },
    logger,
    sleep: noSleep,
  });
  return { adapter, calls: sender.calls };
}

describe('storageToText', () => {
  it('turns block tags into lines and decodes entities', () => {
    expect(storageToText(AWARD_LETTER_STORAGE)).toBe(
      [
        'Reading Together 2026',
        'Riverside Foundation awards &pound;50,000 & support.',
        'Train 40 coaches',
        'Reach 300 pupils by Dec',
        'Report due 2026-06-30',
        'a < b AB',
      ].join('\n'),
    );
  });

  it('drops empty lines and leaves invalid code points as written', () => {
    expect(storageToText('<p>a</p><p></p><p></p><p>b &#99999999;</p>')).toBe('a\nb &#99999999;');
  });
});

describe('createConfluenceAdapter', () => {
  it('returns title and text for the requested page', async () => {
    const { adapter, calls } = setup(
      DEFAULTS.maxLetterChars,
      httpResponse(200, confluencePage('<p>Hello</p>')),
    );
    expect(await adapter.getPageText('12345')).toEqual({
      title: 'Award letter',
      text: 'Hello',
      truncated: false,
    });
    expect(calls).toEqual([['12345']]);
  });

  it('truncates to maxLetterChars and flags it', async () => {
    const { adapter } = setup(5, httpResponse(200, confluencePage('<p>abcdefghij</p>')));
    expect(await adapter.getPageText('1')).toMatchObject({ text: 'abcde', truncated: true });
  });

  it('does not flag text exactly at the cap', async () => {
    const { adapter } = setup(5, httpResponse(200, confluencePage('<p>abcde</p>')));
    expect(await adapter.getPageText('1')).toMatchObject({ text: 'abcde', truncated: false });
  });

  it('maps a missing or hidden page to NOT_FOUND', async () => {
    const { adapter } = setup(DEFAULTS.maxLetterChars, httpResponse(404));
    await expect(adapter.getPageText('1')).rejects.toMatchObject({ code: ERROR_CODES.notFound });
  });

  it('rejects an unexpected response shape', async () => {
    const { adapter } = setup(DEFAULTS.maxLetterChars, httpResponse(200, { title: 'x' }));
    await expect(adapter.getPageText('1')).rejects.toMatchObject({
      code: ERROR_CODES.upstreamFailed,
    });
  });
});
