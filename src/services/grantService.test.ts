import { beforeEach, describe, expect, it } from 'vitest';
import { NO_REPORT_DUE } from '../config/constants';
import { ERROR_CODES, ENTITIES } from '../config/keys';
import { fixedClock, sequentialIds, silentLogger } from '../testing/fakes/ports';
import { createMemoryStorage } from '../testing/fakes/memoryStorage';
import { IDS, makeGrant, makeLink, makeObligation } from '../testing/fixtures/records';
import { createGrantService } from './grantService';
import { createObligationService } from './obligationService';

const fields = {
  funder: 'Riverside Foundation',
  title: 'Reading Together 2026',
  amountMinor: 5_000_000,
  currency: 'GBP',
  periodStart: '2026-01-01',
  periodEnd: '2026-12-31',
};

function setup() {
  const storage = createMemoryStorage();
  const deps = {
    storage,
    clock: fixedClock('2026-06-15T12:00:00.000Z'),
    ids: sequentialIds(),
    logger: silentLogger,
  };
  return { storage, grants: createGrantService(deps), obligations: createObligationService(deps) };
}

describe('grantService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(() => {
    ctx = setup();
  });

  it('saves a new grant as a draft with server-set fields', async () => {
    const grant = await ctx.grants.saveGrant(fields);
    expect(grant).toMatchObject({
      status: 'draft',
      nextReportDue: NO_REPORT_DUE,
      payload: { ...fields, createdAt: '2026-06-15T12:00:00.000Z' },
    });
    expect(await ctx.storage.get(ENTITIES.grant, grant.grantId)).toEqual(grant);
  });

  it('updates an existing grant and keeps status and createdAt', async () => {
    await ctx.storage.put(ENTITIES.grant, makeGrant());
    const grant = await ctx.grants.saveGrant({ ...fields, grantId: IDS.grant, title: 'Renamed' });
    expect(grant).toMatchObject({ status: 'active', payload: { title: 'Renamed' } });
    expect(grant.payload.createdAt).toBe(makeGrant().payload.createdAt);
    expect(grant.payload.updatedAt).toBe('2026-06-15T12:00:00.000Z');
  });

  it('keeps the saved health summary when a grant is edited', async () => {
    const health = {
      status: 'at_risk' as const,
      reasons: [],
      computedAt: '2026-06-01T00:00:00.000Z',
    };
    const base = makeGrant();
    await ctx.storage.put(ENTITIES.grant, { ...base, payload: { ...base.payload, health } });
    const grant = await ctx.grants.saveGrant({ ...fields, grantId: IDS.grant });
    expect(grant.payload.health).toEqual(health);
  });

  it('refuses to update a grant that does not exist', async () => {
    await expect(ctx.grants.saveGrant({ ...fields, grantId: IDS.grant })).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
  });

  it('activates a draft, is idempotent, and refuses a closed grant', async () => {
    await ctx.storage.put(ENTITIES.grant, makeGrant({ status: 'draft' }));
    expect((await ctx.grants.activateGrant(IDS.grant)).status).toBe('active');
    expect((await ctx.grants.activateGrant(IDS.grant)).status).toBe('active');
    await ctx.storage.put(ENTITIES.grant, makeGrant({ status: 'closed' }));
    await expect(ctx.grants.activateGrant(IDS.grant)).rejects.toMatchObject({
      code: ERROR_CODES.validationFailed,
      fields: ['status'],
    });
  });

  it('closes a draft or active grant, reopens it to active, and moves it between lists', async () => {
    await ctx.storage.put(ENTITIES.grant, makeGrant());
    expect((await ctx.grants.closeGrant(IDS.grant)).status).toBe('closed');
    expect((await ctx.grants.closeGrant(IDS.grant)).status).toBe('closed');
    expect((await ctx.grants.listGrants({})).items).toEqual([]);
    expect((await ctx.grants.listGrants({ status: 'closed' })).items).toHaveLength(1);
    const reopened = await ctx.grants.reopenGrant(IDS.grant);
    expect(reopened).toMatchObject({ status: 'active' });
    expect(reopened.payload.updatedAt).toBe('2026-06-15T12:00:00.000Z');
    expect((await ctx.grants.listGrants({})).items).toHaveLength(1);
  });

  it('refuses to reopen a draft and reports a missing grant', async () => {
    await ctx.storage.put(ENTITIES.grant, makeGrant({ status: 'draft' }));
    await expect(ctx.grants.reopenGrant(IDS.grant)).rejects.toMatchObject({
      code: ERROR_CODES.validationFailed,
      fields: ['status'],
    });
    await expect(ctx.grants.closeGrant(IDS.grant2)).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
  });

  it('lists active grants by default, soonest report first, with a cursor', async () => {
    await ctx.storage.put(ENTITIES.grant, makeGrant({ nextReportDue: '2026-09-01' }));
    await ctx.storage.put(
      ENTITIES.grant,
      makeGrant({ grantId: IDS.grant2, nextReportDue: '2026-03-01' }),
    );
    await ctx.storage.put(ENTITIES.grant, makeGrant({ grantId: IDS.reportRun, status: 'draft' }));
    const first = await ctx.grants.listGrants({ limit: 1 });
    expect(first.items.map((g) => g.grantId)).toEqual([IDS.grant2]);
    const second = await ctx.grants.listGrants({ limit: 1, cursor: first.nextCursor ?? '' });
    expect(second.items.map((g) => g.grantId)).toEqual([IDS.grant]);
    const drafts = await ctx.grants.listGrants({ status: 'draft' });
    expect(drafts.items.map((g) => g.grantId)).toEqual([IDS.reportRun]);
  });

  it('returns a grant with its obligations and links, and not found otherwise', async () => {
    await ctx.storage.put(ENTITIES.grant, makeGrant());
    await ctx.storage.put(ENTITIES.obligation, makeObligation());
    await ctx.storage.put(ENTITIES.link, makeLink());
    const detail = await ctx.grants.getGrant(IDS.grant);
    expect(detail.obligations).toHaveLength(1);
    expect(detail.links).toEqual([makeLink()]);
    await expect(ctx.grants.getGrant(IDS.grant2)).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
  });
});

describe('obligationService', () => {
  let ctx: ReturnType<typeof setup>;
  beforeEach(async () => {
    ctx = setup();
    await ctx.storage.put(ENTITIES.grant, makeGrant());
  });

  it('creates an obligation and edits it in place', async () => {
    const created = await ctx.obligations.saveObligation({
      grantId: IDS.grant,
      kind: 'deliverable',
      title: 'Train coaches',
    });
    const edited = await ctx.obligations.saveObligation({
      grantId: IDS.grant,
      kind: 'deliverable',
      obligationId: created.obligationId,
      title: 'Train 40 coaches',
    });
    expect(edited.obligationId).toBe(created.obligationId);
    expect(edited.createdAt).toBe(created.createdAt);
    expect(edited.payload.title).toBe('Train 40 coaches');
  });

  it('keeps grant.nextReportDue at the earliest upcoming report', async () => {
    const save = (dueDate: string, obligationId?: string) =>
      ctx.obligations.saveObligation({
        grantId: IDS.grant,
        kind: 'report',
        title: 'Report',
        dueDate,
        ...(obligationId ? { obligationId } : {}),
      });
    const nextDue = async () => (await ctx.storage.get(ENTITIES.grant, IDS.grant))?.nextReportDue;
    const late = await save('2026-12-01');
    expect(await nextDue()).toBe('2026-12-01');
    await save('2026-09-30');
    expect(await nextDue()).toBe('2026-09-30');
    await save('2026-01-31');
    expect(await nextDue()).toBe('2026-09-30');
    await save('2026-02-01', late.obligationId);
    expect(await nextDue()).toBe('2026-09-30');
  });

  it('rejects an unknown grant, an unknown obligation id, and exceeding the cap', async () => {
    const base = { kind: 'deliverable', title: 'T' } as const;
    await expect(
      ctx.obligations.saveObligation({ ...base, grantId: IDS.grant2 }),
    ).rejects.toMatchObject({ code: ERROR_CODES.notFound });
    await expect(
      ctx.obligations.saveObligation({ ...base, grantId: IDS.grant, obligationId: IDS.obligation }),
    ).rejects.toMatchObject({ code: ERROR_CODES.notFound });
    for (let i = 0; i < 100; i += 1) {
      await ctx.obligations.saveObligation({ ...base, grantId: IDS.grant });
    }
    await expect(
      ctx.obligations.saveObligation({ ...base, grantId: IDS.grant }),
    ).rejects.toMatchObject({ code: ERROR_CODES.validationFailed, fields: ['grantId'] });
  });
});
