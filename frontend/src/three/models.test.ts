import { describe, expect, it } from 'vitest';
import { IDS, makeDetail, makeGrant, makeHealth } from '../test/fixtures';
import { frame } from './camera';
import { FOLIO, SEAL } from './layout';
import { folioParts, railParts, sealParts } from './models';

const today = '2026-05-01';
const leadDays = 14;
const grantAt = (n: number, amountMinor: number, nextReportDue = '9999-12-31') =>
  makeGrant({
    grantId: `00000000-0000-4000-8000-00000000000${String(n)}`,
    nextReportDue,
    payload: { ...makeGrant().payload, title: `Grant ${String(n)}`, amountMinor },
  });

describe('folioParts', () => {
  it('draws no slab for no grants', () => {
    expect(folioParts([], today, leadDays)).toEqual([]);
  });

  it('caps slabs at the maximum and buckets thickness by award size', () => {
    const grants = Array.from({ length: 9 }, (_, i) => grantAt(i, (i + 1) * 100));
    const parts = folioParts(grants, today, leadDays);
    expect(new Set(parts.filter((p) => p.id).map((p) => p.id)).size).toBe(FOLIO.max);
    const body = (n: number) => parts.find((p) => p.key.endsWith(`${String(n)}-body`));
    expect(body(0)?.size[1]).toBe(FOLIO.thickness[0]);
    expect(body(6)?.size[1]).toBe(FOLIO.thickness[2]);
  });

  it('adds a tab only for a report due within the lead time or late', () => {
    const soon = grantAt(1, 100, '2026-05-15');
    const beyond = grantAt(4, 100, '2026-05-16');
    const late = grantAt(2, 100, '2026-04-01');
    const far = grantAt(3, 100, '2026-12-31');
    const tabs = folioParts([soon, late, far, beyond], today, leadDays).filter((p) =>
      p.key.endsWith('-tab'),
    );
    expect(tabs.map((p) => p.id)).toEqual([soon.grantId, late.grantId]);
  });

  it('draws a draft slab in a lighter colour than an active one', () => {
    const draft = makeGrant({ status: 'draft' });
    const bodies = folioParts([draft, grantAt(2, 1)], today, leadDays).filter((p) =>
      p.key.endsWith('-body'),
    );
    expect(bodies.map((p) => p.color)).toEqual(['surface-sunken', 'surface-raised']);
  });

  it('engraves a different shape for each status', () => {
    const grants = [grantAt(1, 1), grantAt(2, 1)];
    grants[0] = {
      ...grants[0]!,
      payload: {
        ...grants[0]!.payload,
        health: { status: 'overdue', reasons: [], computedAt: '2026-05-01T00:00:00.000Z' },
      },
    };
    const shapes = folioParts(grants, today, leadDays)
      .filter((p) => p.kind === 'mark')
      .map((p) => p.shape);
    expect(shapes).toEqual(['square', 'ring']);
  });
});

describe('railParts', () => {
  const detail = makeDetail();
  const period = { start: '2026-01-01', end: '2026-12-31' };

  it('places a peg by due date, sized by completion, and a today marker', () => {
    const parts = railParts(detail.obligations, makeHealth(), period, today);
    const peg = parts.find((p) => p.id === IDS.obligation);
    expect(peg?.label).toBe('Train 40 volunteer coaches');
    const marker = parts.find((p) => p.key === 'today');
    expect(marker?.pos[0]).toBeLessThan(peg?.pos[0] ?? 0);
    expect(marker?.from).toBeDefined();
  });

  it('skips obligations without a due date', () => {
    const [first] = detail.obligations;
    const undated = { ...first!, dueDate: undefined };
    const parts = railParts([undated], undefined, period, today);
    expect(parts.some((p) => p.id)).toBe(false);
    expect(parts.some((p) => p.key === 'rail')).toBe(true);
    expect(parts.some((p) => p.key === 'today')).toBe(true);
  });
});

describe('sealParts', () => {
  const notches = (gaps: number) => sealParts(gaps, false).filter((p) => p.key.startsWith('notch'));

  it('cuts one notch per gap, capped', () => {
    expect(notches(0)).toHaveLength(0);
    expect(notches(3)).toHaveLength(3);
    expect(notches(40)).toHaveLength(SEAL.maxNotches);
  });

  it('lowers only once stamped', () => {
    const open = sealParts(1, false).find((p) => p.key === 'seal-open');
    const stamped = sealParts(1, true).find((p) => p.key === 'seal-stamped');
    expect(open?.from).toBeUndefined();
    expect(stamped?.from?.[1]).toBeGreaterThan(stamped?.pos[1] ?? 0);
  });
});

describe('frame', () => {
  it('fits the parts inside the box', () => {
    const parts = folioParts([grantAt(1, 1), grantAt(2, 2)], today, leadDays);
    expect(frame(parts, FOLIO.size).zoom).toBeGreaterThan(0);
    expect(frame([], FOLIO.size).zoom).toBe(1);
  });
});
