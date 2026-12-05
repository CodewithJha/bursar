import type { GrantHealth } from '../../../src/contracts';
import { copy } from '../copy/en';
import './status-mark.css';

export type HealthStatus = GrantHealth['health']['status'];

// 12px glyphs on a 12-unit grid; each status has its own shape so colour is never the only cue.
const SHAPES: Record<HealthStatus, React.JSX.Element> = {
  on_track: <circle cx="6" cy="6" r="5" fill="currentColor" />,
  complete: <path d="M6 0.5 11.5 6 6 11.5 0.5 6z" fill="currentColor" />,
  at_risk: <path d="M6 1 11.5 11H0.5z" fill="none" stroke="currentColor" strokeWidth="1.5" />,
  overdue: <path d="M1 1h7l3 3v7H1z" fill="currentColor" />,
  unlinked: <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeWidth="1.5" />,
};

/** One status per row: glyph plus label, colour on both. */
export function StatusMark({ status }: { status: HealthStatus }): React.JSX.Element {
  return (
    <span className="status" data-status={status}>
      <svg className="status-glyph" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
        {SHAPES[status]}
      </svg>
      <span>{copy.status[status]}</span>
    </span>
  );
}
