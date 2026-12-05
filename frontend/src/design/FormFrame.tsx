import { useId } from 'react';
import { copy } from '../copy/en';
import { Callout } from './Callout';

type Props = {
  heading: string;
  form: {
    ref: React.RefObject<HTMLFormElement | null>;
    onSubmit: (event: React.SyntheticEvent) => Promise<void>;
    formError: string | null;
    submitting: boolean;
  };
  onCancel: () => void;
  children: React.ReactNode;
};

/** Shared chrome for the three entry forms: heading, fields, error callout, Save and Cancel. */
export function FormFrame({ heading, form, onCancel, children }: Props): React.JSX.Element {
  const headingId = useId();
  return (
    <form
      ref={form.ref}
      className="form"
      aria-labelledby={headingId}
      noValidate
      onSubmit={(event) => void form.onSubmit(event)}
    >
      <h2 id={headingId} className="wide">
        {heading}
      </h2>
      {children}
      {form.formError ? (
        <div className="wide">
          <Callout tone="error" lead={copy.form.errorLead}>
            {form.formError}
          </Callout>
        </div>
      ) : null}
      <div className="actions">
        <button type="button" className="button button-secondary" onClick={onCancel}>
          {copy.form.cancel}
        </button>
        <button type="submit" className="button button-primary" disabled={form.submitting}>
          {form.submitting ? copy.form.saving : copy.form.save}
        </button>
      </div>
    </form>
  );
}
