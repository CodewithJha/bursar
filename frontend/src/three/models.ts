import type { Grant, GrantHealth, Obligation } from '../../../src/contracts';
import type { HealthStatus } from '../design/StatusMark';
import { FOLIO, GROUND_OPACITY, HALF, MARK_EPSILON, RAIL, SEAL } from './layout';
import type { MarkShape, Part, Token, Vec3 } from './parts';

/** Status colour and engraved shape; mirrors StatusMark so 3D never carries meaning by colour alone. */
export const STATUS_LOOK: Record<HealthStatus, { color: Token; shape: MarkShape }> = {
  on_track: { color: 'moss-700', shape: 'circle' },
  complete: { color: 'moss-700', shape: 'diamond' },
  at_risk: { color: 'ochre-400', shape: 'triangle' },
  overdue: { color: 'madder-700', shape: 'square' },
  unlinked: { color: 'ink-500', shape: 'ring' },
};

const MS_PER_DAY = 86_400_000;
const dayOf = (isoDate: string): number => Date.parse(`${isoDate}T00:00:00Z`) / MS_PER_DAY;
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export const grantStatus = (grant: Grant): HealthStatus =>
  grant.payload.health?.status ?? 'unlinked';

const ground = (key: string, size: Vec3, y: number): Part => ({
  key,
  kind: 'disc',
  pos: [0, y, 0],
  size,
  color: 'ink-900',
  opacity: GROUND_OPACITY,
});

/** One slab per grant, shingled front to back; thickness is the award size relative to the largest shown. A report due within `leadDays` (or late) gets a tab. */
export function folioParts(grants: Grant[], today: string, leadDays: number): Part[] {
  const shown = grants.slice(0, FOLIO.max);
  const largest = Math.max(...shown.map((grant) => grant.payload.amountMinor), 1);
  const { width, depth, thickness, markInset, markSize, tab, settleDrop } = FOLIO;
  const parts: Part[] = [];
  let y = 0;
  shown.forEach((grant, index) => {
    const bucket = Math.min(
      thickness.length - 1,
      Math.floor((grant.payload.amountMinor / largest) * thickness.length),
    );
    const high = thickness[bucket] ?? thickness[0];
    const { color, shape } = STATUS_LOOK[grantStatus(grant)];
    const id = grant.grantId;
    const z = ((shown.length - 1) / 2 - index) * FOLIO.stagger;
    const mid = y + high / 2;
    const top = y + high;
    const common = { id, label: grant.payload.title, lifts: true } as const;
    const settle = (pos: Vec3): Pick<Part, 'pos' | 'from'> => ({
      pos,
      from: [pos[0], pos[1] + settleDrop, pos[2]],
    });
    const body = settle([0, mid, z]);
    parts.push(
      {
        ...common,
        ...body,
        key: `${id}-body`,
        kind: 'box',
        size: [width, high, depth],
        color: grant.status === 'draft' ? 'surface-sunken' : 'surface-raised',
      },
      {
        ...common,
        ...body,
        key: `${id}-band`,
        kind: 'box',
        size: [width + FOLIO.bandOverhang, high * FOLIO.bandShare, depth + FOLIO.bandOverhang],
        color,
      },
      {
        ...common,
        ...settle([
          -width * HALF + markInset.x,
          top + MARK_EPSILON,
          z + depth * HALF - markInset.z,
        ]),
        key: `${id}-mark`,
        kind: 'mark',
        shape,
        size: [markSize, 0, markSize],
        color,
      },
    );
    if (dayOf(grant.nextReportDue) - dayOf(today) <= leadDays) {
      parts.push({
        ...common,
        ...settle([width * HALF + tab.overhang, top - tab.sink, z]),
        key: `${id}-tab`,
        kind: 'box',
        size: tab.size,
        color: 'ochre-400',
      });
    }
    y += high + FOLIO.gap;
  });
  if (shown.length > 0) {
    const span = (shown.length - 1) * FOLIO.stagger;
    const margin = FOLIO.groundMargin;
    parts.unshift(ground('folio-ground', [width + margin, MARK_EPSILON, depth + span + margin], 0));
  }
  return parts;
}

type Period = { start: string; end: string };

/** A rail along the grant period; pegs sit at due dates, tall by completion, with a clay marker at today. */
export function railParts(
  obligations: Obligation[],
  health: GrantHealth | undefined,
  period: Period,
  today: string,
): Part[] {
  const { length, depth, thickness, groundMargin } = RAIL;
  const span = dayOf(period.end) - dayOf(period.start);
  const xAt = (isoDate: string): number =>
    (span > 0 ? clamp01((dayOf(isoDate) - dayOf(period.start)) / span) - HALF : 0) * length;
  const parts: Part[] = [
    ground('rail-ground', [length + groundMargin, MARK_EPSILON, depth + groundMargin], 0),
    {
      key: 'rail',
      kind: 'box',
      pos: [0, thickness / 2, 0],
      size: [length, thickness, depth],
      color: 'surface-raised',
    },
  ];
  for (const obligation of obligations) {
    if (!obligation.dueDate) continue;
    const entry = health?.obligations.find((item) => item.obligationId === obligation.obligationId);
    const status: HealthStatus = entry?.health.status ?? 'unlinked';
    const { done, total, unlinked } = entry?.progress ?? { done: 0, total: 0, unlinked: true };
    const ratio = status === 'complete' ? 1 : unlinked || total === 0 ? 0 : clamp01(done / total);
    const high = RAIL.pegMin + ratio * (RAIL.pegMax - RAIL.pegMin);
    parts.push({
      key: obligation.obligationId,
      id: obligation.obligationId,
      label: obligation.payload.title,
      kind: 'disc',
      pos: [xAt(obligation.dueDate), thickness + high / 2, 0],
      size: [RAIL.pegWidth, high, RAIL.pegWidth],
      color: STATUS_LOOK[status].color,
    });
  }
  const marker = (x: number): Vec3 => [x, thickness + RAIL.markerHeight / 2, 0];
  parts.push({
    key: 'today',
    kind: 'box',
    pos: marker(xAt(today)),
    size: [RAIL.markerWidth, RAIL.markerHeight, depth + RAIL.markerOverhang],
    color: 'clay-600',
    from: marker(-length / 2),
  });
  return parts;
}

/** A stamp disc: rim notches count the evidence gaps; lowering it onto the sheet means published. */
export function sealParts(gaps: number, stamped: boolean): Part[] {
  const { radius, thickness, notch } = SEAL;
  const sheet = 2 * radius + SEAL.sheetMargin;
  const rest = thickness / 2 + SEAL.sheetThickness;
  const lifted = rest + SEAL.lift;
  const state = stamped ? 'stamped' : 'open';
  const lower = (x: number, z: number, dy = 0): Pick<Part, 'pos' | 'from'> => ({
    pos: [x, (stamped ? rest : lifted) + dy, z],
    ...(stamped ? { from: [x, lifted + dy, z] as const } : {}),
  });
  const notches = Math.min(gaps, SEAL.maxNotches);
  return [
    ground('seal-ground', [sheet, MARK_EPSILON, sheet], 0),
    {
      key: 'sheet',
      kind: 'box',
      pos: [0, SEAL.sheetThickness / 2, 0],
      size: [sheet, SEAL.sheetThickness, sheet],
      color: 'surface-raised',
    },
    {
      key: `seal-${state}`,
      kind: 'disc',
      ...lower(0, 0),
      size: [2 * radius, thickness, 2 * radius],
      color: stamped ? 'clay-600' : 'surface-sunken',
    },
    {
      key: `seal-ring-${state}`,
      kind: 'mark',
      shape: 'ring',
      ...lower(0, 0, thickness / 2 + MARK_EPSILON),
      size: [radius * SEAL.ringScale, 0, radius * SEAL.ringScale],
      color: stamped ? 'on-clay' : 'ink-500',
    },
    ...Array.from({ length: notches }, (_, index): Part => {
      const angle = (2 * Math.PI * index) / notches;
      return {
        key: `notch-${String(index)}-${state}`,
        kind: 'box',
        ...lower(radius * Math.sin(angle), radius * Math.cos(angle)),
        size: [notch, thickness + SEAL.notchOversize, notch],
        color: 'surface-page',
      };
    }),
  ];
}
