import { copy } from '../../copy/en';
import '../grants/grants.css';

/** Open folio drawn for the empty state: two leaves, ruled lines, one clay ribbon. */
function Folio(): React.JSX.Element {
  return (
    <svg
      className="folio"
      viewBox="0 0 160 96"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="miter"
      role="img"
      aria-label={copy.onboarding.folioLabel}
    >
      <path d="M80 12v76M80 12C64 6 36 6 12 12v72c24-6 52-6 68 4M80 12c16-6 44-6 68 0v72c-24-6-52-6-68 4" />
      <path d="M26 30h40M26 44h40M26 58h28M94 30h40M94 44h40M94 58h28" />
      <path className="folio-ribbon" d="M120 12v34l6-6 6 6V12" />
    </svg>
  );
}

export function Onboarding({ onAdd }: { onAdd: () => void }): React.JSX.Element {
  return (
    <section className="onboarding" aria-labelledby="onboarding-heading">
      <Folio />
      <h1 id="onboarding-heading">{copy.onboarding.heading}</h1>
      <p>{copy.onboarding.body}</p>
      <button type="button" className="button button-primary" onClick={onAdd}>
        {copy.grants.add}
      </button>
    </section>
  );
}
