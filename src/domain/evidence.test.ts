import { describe, expect, it } from 'vitest';
import { IDS, makeObligation } from '../testing/fixtures/records';
import { doneWork, makeWork } from '../testing/fixtures/work';
import { buildEvidencePack } from './evidence';
import type { WorkItem } from './types';

const period = { start: '2026-01-01', end: '2026-06-30' };
const coaches = makeObligation();
const indicator = makeObligation({
  obligationId: IDS.obligation2,
  kind: 'indicator',
  payload: { title: 'Children reading at level', unit: 'children' },
});

const pack = (work: WorkItem[], obligation = coaches) =>
  buildEvidencePack([obligation], { [obligation.obligationId]: work }, period);

describe('buildEvidencePack period filtering', () => {
  it.each([
    ['day before start', '2025-12-31', 0],
    ['on start', '2026-01-01', 1],
    ['mid period', '2026-03-15', 1],
    ['on end', '2026-06-30', 1],
    ['day after end', '2026-07-01', 0],
  ])('%s', (_name, completedOn, count) => {
    expect(pack([doneWork('PROJ-1', completedOn)]).items[0]?.completed).toHaveLength(count);
  });

  it.each([
    ['not done', makeWork({ key: 'PROJ-1', completedOn: '2026-03-01' })],
    ['done without a completion date', makeWork({ key: 'PROJ-1', done: true })],
  ])('excludes work that is %s', (_name, work) => {
    const result = pack([work]);
    expect(result.items[0]?.completed).toEqual([]);
    expect(result.allowedKeys).toEqual([]);
  });
});

describe('buildEvidencePack gaps', () => {
  const issues = (n: number): WorkItem[] =>
    Array.from({ length: n }, (_, i) => doneWork(`PROJ-${String(i + 1)}`, '2026-02-01'));

  it.each([
    ['target missed', coaches, 2, [{ completed: 2, target: 40 }]],
    ['target met', makeObligation({ payload: { title: 'Coaches', target: 2 } }), 2, []],
    ['no target, nothing done', indicator, 0, [{ completed: 0, target: undefined }]],
    ['no target, something done', indicator, 1, []],
  ])('%s', (_name, obligation, n, gaps) => {
    expect(pack(issues(n), obligation).gaps).toMatchObject(gaps);
  });

  it('treats an obligation with no entry in the work map as 0 completed', () => {
    const result = buildEvidencePack([coaches], {}, period);
    expect(result.gaps).toEqual([
      { obligationId: IDS.obligation, title: coaches.payload.title, completed: 0, target: 40 },
    ]);
  });
});

describe('buildEvidencePack shape', () => {
  const report = makeObligation({ obligationId: 'r1', kind: 'report', payload: { title: 'Q1' } });
  const restriction = makeObligation({
    obligationId: 'r2',
    kind: 'restriction',
    payload: { title: 'No capital spend' },
  });

  it('keeps only deliverables and indicators, in input order', () => {
    const result = buildEvidencePack([report, indicator, restriction, coaches], {}, period);
    expect(result.items.map((item) => item.kind)).toEqual(['indicator', 'deliverable']);
    expect(result.period).toEqual(period);
  });

  it('lists allowed keys sorted and unique across obligations', () => {
    const result = buildEvidencePack(
      [coaches, indicator],
      {
        [IDS.obligation]: [doneWork('PROJ-9', '2026-02-01'), doneWork('PROJ-2', '2026-02-01')],
        [IDS.obligation2]: [doneWork('PROJ-2', '2026-02-01'), doneWork('PROJ-5', '2026-02-01')],
      },
      period,
    );
    expect(result.allowedKeys).toEqual(['PROJ-2', 'PROJ-5', 'PROJ-9']);
    expect(result.items[0]?.completed.map((c) => c.key)).toEqual(['PROJ-9', 'PROJ-2']);
  });

  it('is deterministic and does not mutate input', () => {
    const work = { [IDS.obligation]: [doneWork('PROJ-1', '2026-02-01')] };
    const snapshot = structuredClone(work);
    expect(buildEvidencePack([coaches], work, period)).toEqual(
      buildEvidencePack([coaches], work, period),
    );
    expect(work).toEqual(snapshot);
  });
});
