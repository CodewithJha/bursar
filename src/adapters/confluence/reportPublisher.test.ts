import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '../../config/keys';
import { createLogger } from '../../observability/logger';
import type { ReportPage } from '../../services/ports';
import { httpResponse, noSleep, queuedSender } from '../../testing/fakes/http';
import { createReportPublisher, type CreatePageBody } from './reportPublisher';

const logger = createLogger('error', 'test', () => undefined);
const page: ReportPage = {
  parentPageId: '555',
  title: 'Report',
  narrative: 'Nothing to report.',
  pack: { period: { start: 'a', end: 'b' }, items: [], gaps: [], allowedKeys: [] },
  incomplete: false,
};
const created = {
  id: '9001',
  _links: { base: 'https://example.atlassian.net/wiki', webui: '/spaces/PROJ/pages/9001' },
};

function setup(
  read: Parameters<typeof queuedSender>[0],
  ...create: Parameters<typeof queuedSender>
) {
  const reads = queuedSender<[string]>(read);
  const creates = queuedSender<[CreatePageBody]>(...create);
  const publisher = createReportPublisher({
    readPage: reads.send,
    createPage: creates.send,
    logger,
    sleep: noSleep,
  });
  return { publisher, reads: reads.calls, creates: creates.calls };
}

describe('createReportPublisher', () => {
  it('creates the page as a child of the parent, in the parent space, and returns its link', async () => {
    const { publisher, reads, creates } = setup(
      httpResponse(200, { spaceId: '77' }),
      httpResponse(200, created),
    );
    expect(await publisher.createReportPage(page)).toEqual({
      id: '9001',
      url: 'https://example.atlassian.net/wiki/spaces/PROJ/pages/9001',
    });
    expect(reads).toEqual([['555']]);
    expect(creates[0]?.[0]).toMatchObject({
      spaceId: '77',
      status: 'current',
      title: 'Report',
      parentId: '555',
      body: { representation: 'storage' },
    });
    expect(creates[0]?.[0].body.value).toContain('<h2>Gaps</h2>');
  });

  it('maps a hidden or missing parent page to NOT_FOUND and creates nothing', async () => {
    const { publisher, creates } = setup(httpResponse(404));
    await expect(publisher.createReportPage(page)).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
    expect(creates).toEqual([]);
  });

  it('maps a refused create to an upstream failure', async () => {
    const { publisher } = setup(httpResponse(200, { spaceId: '77' }), httpResponse(400));
    await expect(publisher.createReportPage(page)).rejects.toMatchObject({
      code: ERROR_CODES.upstreamFailed,
    });
  });

  it('retries a rate-limited create but never a 5xx, which may have created the page', async () => {
    const limited = setup(
      httpResponse(200, { spaceId: '77' }),
      httpResponse(429),
      httpResponse(200, created),
    );
    await limited.publisher.createReportPage(page);
    expect(limited.creates).toHaveLength(2);

    const failed = setup(
      httpResponse(200, { spaceId: '77' }),
      httpResponse(503),
      httpResponse(200, created),
    );
    await expect(failed.publisher.createReportPage(page)).rejects.toMatchObject({
      code: ERROR_CODES.upstreamFailed,
      retryable: false,
    });
    expect(failed.creates).toHaveLength(1);
  });

  it.each([
    ['a parent without a space', httpResponse(200, {}), undefined],
    [
      'a create reply without a link',
      httpResponse(200, { spaceId: '1' }),
      httpResponse(200, { id: '1' }),
    ],
  ])('rejects %s', async (_name, read, create) => {
    const { publisher } = setup(read, ...(create ? [create] : []));
    await expect(publisher.createReportPage(page)).rejects.toMatchObject({
      code: ERROR_CODES.upstreamFailed,
    });
  });
});
