import { useState } from 'react';
import { copy } from '../../copy/en';
import { Callout } from '../../design/Callout';
import { request } from '../../lib/api';
import { errorText } from '../../lib/errors';

type Step = 'idle' | 'confirm' | 'busy';
type Notice = { tone: 'warning' | 'error'; text: string };

/** Button plus confirm step that stores the fictional sample grants; `onLoaded` fires only when something was added. */
export function SampleLoader({ onLoaded }: { onLoaded: () => void }): React.JSX.Element {
  const [step, setStep] = useState<Step>('idle');
  const [notice, setNotice] = useState<Notice | null>(null);

  const load = (): void => {
    setStep('busy');
    setNotice(null);
    request('loadSampleGrants', {}).then(
      ({ data }) => {
        setStep('idle');
        if (data.created > 0) onLoaded();
        else setNotice({ tone: 'warning', text: copy.grants.sample.alreadyLoaded });
      },
      (error: unknown) => {
        setStep('idle');
        setNotice({ tone: 'error', text: errorText(error) });
      },
    );
  };

  return (
    <>
      <button
        type="button"
        className="button button-secondary"
        disabled={step !== 'idle'}
        onClick={() => {
          setStep('confirm');
        }}
      >
        {step === 'busy' ? copy.grants.sample.loading : copy.grants.sample.load}
      </button>
      {step === 'confirm' && (
        <Callout
          tone="warning"
          lead={copy.detail.note}
          action={
            <>
              <button type="button" className="button button-primary" onClick={load}>
                {copy.grants.sample.confirmYes}
              </button>
              <button
                type="button"
                className="button button-tertiary"
                onClick={() => {
                  setStep('idle');
                }}
              >
                {copy.form.cancel}
              </button>
            </>
          }
        >
          {copy.grants.sample.confirm}
        </Callout>
      )}
      {notice && (
        <Callout
          tone={notice.tone}
          lead={notice.tone === 'error' ? copy.form.errorLead : copy.detail.note}
        >
          {notice.text}
        </Callout>
      )}
    </>
  );
}
