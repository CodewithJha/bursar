import { copy } from '../copy/en';

/** Loading placeholder: grey ruled lines where text will appear. Announced once, never decorative noise. */
export function Skeleton({ rows }: { rows: number }): React.JSX.Element {
  return (
    <div role="status" className="skeleton">
      <span className="visually-hidden">{copy.shell.loading}</span>
      {Array.from({ length: rows }, (_, index) => (
        <span key={index} className="skeleton-line" aria-hidden="true" />
      ))}
    </div>
  );
}
