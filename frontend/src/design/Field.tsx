import { useId } from 'react';
import { WarningIcon } from './icons';

type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string };
type Props = {
  label: string;
  helper?: string | undefined;
  error?: string | undefined;
  children: (control: ControlProps) => React.ReactNode;
};

/** Label above the control, helper and error below, tied together for assistive tech. */
export function Field({ label, helper, error, children }: Props): React.JSX.Element {
  const id = useId();
  const helperId = `${id}-helper`;
  const errorId = `${id}-error`;
  const describedBy = [helper ? helperId : '', error ? errorId : ''].filter(Boolean).join(' ');
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        ...(error ? { 'aria-invalid': true as const } : {}),
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
      })}
      {helper ? (
        <span className="helper" id={helperId}>
          {helper}
        </span>
      ) : null}
      {error ? (
        <span className="field-error" id={errorId}>
          <WarningIcon />
          {error}
        </span>
      ) : null}
    </div>
  );
}
