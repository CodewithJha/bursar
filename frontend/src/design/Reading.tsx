import { copy } from '../copy/en';

/** Loading state: static text with a 1px rule that advances in steps once, never a spinner. */
export function Reading(): React.JSX.Element {
  return (
    <div role="status" className="reading">
      <p>{copy.shell.loading}</p>
      <span className="reading-rule" aria-hidden="true" />
    </div>
  );
}
