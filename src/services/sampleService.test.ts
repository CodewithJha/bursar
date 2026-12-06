import { describe, expect, it, vi } from 'vitest';
import { ENTITIES } from '../config/keys';
import { SAMPLE_GRANTS } from '../config/sampleGrants';
import { createMemoryStorage } from '../testing/fakes/memoryStorage';
import { fixedClock, silentLogger } from '../testing/fakes/ports';
import { createGrantService } from './grantService';
import { createSampleService } from './sampleService';
import { createStatusService } from './statusService';
import { DEFAULTS } from '../config/constants';
import type { JiraPort } from './ports';

function setup(iso = '2026-06-15T12:00:00.000Z') {
  const storage = createMemoryStorage();
  const clock = fixedClock(iso);
  const searchLinkedIssues = vi.fn(() => Promise.reject(new Error('no Jira')));
  const jira: JiraPort = { searchLinkedIssues };
  const status = createStatusService({ storage, jira, clock, config: DEFAULTS });
  const deps = { storage, clock, logger: silentLogger };
  return {
    storage,
    searchLinkedIssues,
    sample: createSampleService({ ...deps, status }),
    grants: createGrantService({ ...deps, ids: { newId: () => 'unused' } }),
  };
}

describe('sampleService', () => {
  it('stores one grant per status with 2-3 dated obligations, relative to today', async () => {
    const { sample, grants, storage } = setup();
    expect(await sample.loadSampleGrants()).toEqual({ created: SAMPLE_GRANTS.length });
    for (const status of ['active', 'draft', 'closed'] as const) {
      expect((await grants.listGrants({ status })).items.length).toBeGreaterThan(0);
    }
    const active = (await grants.listGrants({})).items;
    expect(active).toHaveLength(2);
    const [healthy, late] = ['Neighbourhood Reading Coaches', 'Evening Study Hubs'].map((title) =>
      active.find((g) => g.payload.title === title),
    );
    expect(healthy?.payload.periodStart).toBe('2026-02-15');
    expect(healthy?.nextReportDue).toBe('2026-07-15');
    const detail = await grants.getGrant(late?.grantId ?? '');
    expect(detail.obligations).toHaveLength(3);
    expect(detail.obligations.filter((o) => (o.dueDate ?? '') < '2026-06-15')).toHaveLength(2);
    expect(await storage.get(ENTITIES.grant, late?.grantId ?? '')).toBeDefined();
  });

  it('saves health on each grant without calling Jira', async () => {
    const { sample, grants, searchLinkedIssues } = setup();
    await sample.loadSampleGrants();
    const items = [
      ...(await grants.listGrants({})).items,
      ...(await grants.listGrants({ status: 'closed' })).items,
    ];
    expect(items.length).toBeGreaterThan(0);
    for (const grant of items) expect(grant.payload.health).toBeDefined();
    const byTitle = (title: string) => items.find((g) => g.payload.title === title);
    expect(byTitle('Winter Warm Rooms')?.payload.health?.status).toBe('overdue');
    expect(byTitle('Evening Study Hubs')?.payload.health?.status).toBe('overdue');
    expect(byTitle('Neighbourhood Reading Coaches')?.payload.health?.status).toBe('unlinked');
    expect(searchLinkedIssues).not.toHaveBeenCalled();
  });

  it('creates nothing on a second call and repairs a partial load', async () => {
    const { sample, grants, storage } = setup();
    await sample.loadSampleGrants();
    expect(await sample.loadSampleGrants()).toEqual({ created: 0 });
    const closed = (await grants.listGrants({ status: 'closed' })).items[0];
    await storage.remove(ENTITIES.grant, closed?.grantId ?? '');
    expect(await sample.loadSampleGrants()).toEqual({ created: 1 });
    expect((await grants.getGrant(closed?.grantId ?? '')).obligations).toHaveLength(2);
  });
});
