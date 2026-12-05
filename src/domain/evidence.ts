import { EVIDENCE_KINDS } from '../config/constants';
import type { Obligation } from '../contracts';
import type { IsoDate, WorkItem } from './types';

export interface Period {
  start: IsoDate;
  end: IsoDate;
}

export interface EvidenceItem {
  obligationId: string;
  title: string;
  kind: Obligation['kind'];
  target?: number | undefined;
  unit?: string | undefined;
  completed: { key: string; summary: string }[];
}

export interface EvidenceGap {
  obligationId: string;
  title: string;
  completed: number;
  target?: number | undefined;
}

export interface EvidencePack {
  period: Period;
  items: EvidenceItem[];
  gaps: EvidenceGap[];
  /** Sorted, unique issue keys a report may cite. */
  allowedKeys: string[];
}

const evidenceKinds = new Set<string>(EVIDENCE_KINDS);

const completedInPeriod = (item: WorkItem, period: Period): boolean =>
  item.done &&
  item.completedOn !== undefined &&
  item.completedOn >= period.start &&
  item.completedOn <= period.end;

/** A gap is nothing completed, or fewer completed than a stated target. */
const hasGap = (item: EvidenceItem): boolean =>
  item.completed.length === 0 || (item.target !== undefined && item.completed.length < item.target);

export function buildEvidencePack(
  obligations: readonly Obligation[],
  workByObligation: Readonly<Record<string, readonly WorkItem[]>>,
  period: Period,
): EvidencePack {
  const items = obligations
    .filter((obligation) => evidenceKinds.has(obligation.kind))
    .map((obligation) => ({
      obligationId: obligation.obligationId,
      title: obligation.payload.title,
      kind: obligation.kind,
      target: obligation.payload.target,
      unit: obligation.payload.unit,
      completed: (workByObligation[obligation.obligationId] ?? [])
        .filter((work) => completedInPeriod(work, period))
        .map(({ key, summary }) => ({ key, summary })),
    }));
  return {
    period,
    items,
    gaps: items.filter(hasGap).map(({ obligationId, title, target, completed }) => ({
      obligationId,
      title,
      target,
      completed: completed.length,
    })),
    allowedKeys: [...new Set(items.flatMap((item) => item.completed.map(({ key }) => key)))].sort(),
  };
}
