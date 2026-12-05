import { router } from '@forge/bridge';
import { useId } from 'react';
import { relatedItemSchema } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Callout } from '../../design/Callout';
import { request } from '../../lib/api';
import { useAsync } from '../../lib/useAsync';
import './context.css';

const text = copy.related;
const KINDS = relatedItemSchema.shape.kind.options;

export function RelatedContext({ grantId }: { grantId: string }): React.JSX.Element {
  const [state, reload] = useAsync(() => request('findRelatedContext', { grantId }), [grantId]);
  const headingId = useId();

  return (
    <section className="stack" aria-labelledby={headingId}>
      <h2 id={headingId}>{text.heading}</h2>
      <p>{text.intro}</p>
      {state.status === 'loading' ? <p role="status">{copy.shell.loading}</p> : null}
      {state.status === 'error' ? (
        <Callout
          tone="error"
          lead={text.loadFailed}
          action={
            <button type="button" className="button button-tertiary" onClick={reload}>
              {copy.grants.retry}
            </button>
          }
        >
          {state.message}
        </Callout>
      ) : null}
      {state.status === 'ready' ? (
        <>
          {state.warnings.length > 0 ? (
            <Callout tone="warning" lead={text.incompleteLead}>
              {state.warnings.join(' ')}
            </Callout>
          ) : null}
          {state.data.items.length === 0 ? <p>{text.empty}</p> : null}
          {KINDS.map((kind) => {
            const items = state.data.items.filter((item) => item.kind === kind);
            return items.length === 0 ? null : (
              <div key={kind} className="stack-tight">
                <h3>{text.groups[kind]}</h3>
                <ul className="related-list">
                  {items.map(({ id, title, url }) => (
                    <li key={id}>
                      {url ? (
                        <a
                          href={url}
                          aria-label={text.open(title)}
                          onClick={(event) => {
                            event.preventDefault();
                            void router.open(url);
                          }}
                        >
                          {title}
                        </a>
                      ) : (
                        title
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </>
      ) : null}
    </section>
  );
}
