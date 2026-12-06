import { describe, expect, it, vi } from 'vitest';
import { ENTITIES, ERROR_CODES } from '../config/keys';
import { WARNINGS } from '../config/messages';
import { createMemoryStorage } from '../testing/fakes/memoryStorage';
import { silentLogger } from '../testing/fakes/ports';
import { IDS, makeGrant, makeLink, makeObligation } from '../testing/fixtures/records';
import { createContextService } from './contextService';
import type { GraphPort, ProjectPort, RelatedItem } from './ports';

const item: RelatedItem = { id: 'a', kind: 'page', title: 'Budget', url: 'https://x' };

async function setup(options: {
  sourcePageId?: string;
  link?: string;
  graphWarnings?: string[];
  projectIds?: Record<string, string | Error>;
  featureTwg?: boolean;
}) {
  const storage = createMemoryStorage();
  const base = makeGrant();
  await storage.put(ENTITIES.grant, {
    ...base,
    payload: {
      ...base.payload,
      ...(options.sourcePageId ? { sourcePageId: options.sourcePageId } : {}),
    },
  });
  await storage.put(ENTITIES.obligation, makeObligation());
  if (options.link) {
    await storage.put(ENTITIES.link, makeLink({ payload: { type: 'epic', value: options.link } }));
    await storage.put(
      ENTITIES.link,
      makeLink({ linkId: IDS.link2, payload: { type: 'jql', value: 'project = PROJ' } }),
    );
  }
  const findRelated = vi.fn<GraphPort['findRelated']>(() =>
    Promise.resolve({ items: [item], warnings: options.graphWarnings ?? [] }),
  );
  const projects: ProjectPort = {
    getProjectId: (key) => {
      const answer = options.projectIds?.[key];
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
  const service = createContextService({
    storage,
    graph: { findRelated },
    projects,
    config: { featureTwg: options.featureTwg ?? true },
    logger: silentLogger,
  });
  return { service, findRelated };
}

describe('contextService.findRelated', () => {
  it('asks the graph about the award-letter page and the linked Jira projects', async () => {
    const { service, findRelated } = await setup({
      sourcePageId: '77',
      link: 'PROJ-1',
      projectIds: { PROJ: '10001' },
    });
    expect(await service.findRelated(IDS.grant, 'cloud')).toEqual({ items: [item], warnings: [] });
    expect(findRelated).toHaveBeenCalledWith({
      cloudId: 'cloud',
      pageId: '77',
      projectIds: ['10001'],
    });
  });

  it('omits the page and drops projects that cannot be resolved', async () => {
    const { service, findRelated } = await setup({ link: 'PROJ-1', projectIds: {} });
    await service.findRelated(IDS.grant, 'cloud');
    expect(findRelated).toHaveBeenCalledWith({ cloudId: 'cloud', projectIds: [] });
  });

  it('keeps the graph result and warns once when a project lookup fails', async () => {
    const { service } = await setup({
      link: 'PROJ-1',
      projectIds: { PROJ: new Error('down') },
      graphWarnings: [WARNINGS.twgIncomplete],
    });
    expect((await service.findRelated(IDS.grant, 'cloud')).warnings).toEqual([
      WARNINGS.twgIncomplete,
    ]);
  });

  it('returns nothing without calling the graph when the feature is off', async () => {
    const { service, findRelated } = await setup({ featureTwg: false });
    expect(await service.findRelated(IDS.grant, 'cloud')).toEqual({ items: [], warnings: [] });
    expect(findRelated).not.toHaveBeenCalled();
  });

  it('rejects an unknown grant', async () => {
    const { service } = await setup({});
    await expect(service.findRelated('missing', 'cloud')).rejects.toMatchObject({
      code: ERROR_CODES.notFound,
    });
  });
});
