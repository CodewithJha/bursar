import { beforeEach, describe, expect, it } from 'vitest';
import { LIMITS } from '../config/constants';
import { ENTITIES, ERROR_CODES } from '../config/keys';
import { createMemoryStorage } from '../testing/fakes/memoryStorage';
import { fixedClock, sequentialIds, silentLogger } from '../testing/fakes/ports';
import { IDS, makeLink, makeObligation } from '../testing/fixtures/records';
import { createLinkService } from './linkService';

const input = {
  grantId: IDS.grant,
  obligationId: IDS.obligation,
  type: 'epic',
  value: 'PROJ-1',
} as const;

describe('linkService', () => {
  let storage: ReturnType<typeof createMemoryStorage>;
  let service: ReturnType<typeof createLinkService>;
  beforeEach(async () => {
    storage = createMemoryStorage();
    service = createLinkService({
      storage,
      clock: fixedClock('2026-06-15T12:00:00.000Z'),
      ids: sequentialIds(),
      logger: silentLogger,
    });
    await storage.put(ENTITIES.obligation, makeObligation());
  });

  it('stores a link and removes it again', async () => {
    const link = await service.linkWork(input);
    expect(link).toMatchObject({ grantId: IDS.grant, payload: { type: 'epic', value: 'PROJ-1' } });
    expect(await storage.get(ENTITIES.link, link.linkId)).toEqual(link);
    await service.unlinkWork(link.linkId);
    expect(await storage.get(ENTITIES.link, link.linkId)).toBeUndefined();
  });

  it('rejects an unknown obligation or one that belongs to another grant', async () => {
    await expect(
      service.linkWork({ ...input, obligationId: IDS.obligation2 }),
    ).rejects.toMatchObject({ code: ERROR_CODES.notFound });
    await expect(service.linkWork({ ...input, grantId: IDS.grant2 })).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
  });

  it('rejects links beyond the per-obligation cap', async () => {
    for (let i = 0; i < LIMITS.maxLinksPerObligation; i += 1) {
      await service.linkWork({ ...input, value: `PROJ-${String(i + 1)}` });
    }
    await expect(service.linkWork(input)).rejects.toMatchObject({
      code: ERROR_CODES.validationFailed,
      fields: ['obligationId'],
    });
  });

  it('reports a missing link on unlink', async () => {
    await storage.put(ENTITIES.link, makeLink());
    await expect(service.unlinkWork(IDS.link2)).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
  });
});
