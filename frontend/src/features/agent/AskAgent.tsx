import { rovo } from '@forge/bridge';
import { useEffect, useState } from 'react';
import { copy } from '../../copy/en';
import { AGENT } from '../../lib/constants';

/** Rovo may be off or the bridge call may fail; either way the app works without the button. */
async function rovoEnabled(): Promise<boolean> {
  try {
    return await rovo.isEnabled();
  } catch {
    return false;
  }
}

/** Opens the Bursar Advisor in the Rovo chat; renders nothing unless Rovo is enabled. */
export function AskAgent(): React.JSX.Element | null {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    void rovoEnabled().then(setEnabled);
  }, []);

  if (!enabled) return null;
  const open = (): void => {
    setFailed(false);
    rovo
      .open({
        type: 'forge',
        agentKey: AGENT.key,
        agentName: AGENT.name,
        prompt: copy.agent.prompt,
      })
      .catch(() => {
        setFailed(true);
      });
  };
  return (
    <div className="ask-agent">
      {failed ? <span role="alert">{copy.agent.openFailed}</span> : null}
      <button type="button" className="button button-secondary" onClick={open}>
        {copy.agent.ask}
      </button>
    </div>
  );
}
