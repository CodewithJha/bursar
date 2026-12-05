import { useId, useState } from 'react';
import type { GrantDetail as Detail } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { PlusIcon } from '../../design/icons';
import { LinkForm } from './LinkForm';

type Props = {
  grantId: string;
  obligations: Detail['obligations'];
  links: Detail['links'];
  onChanged: () => void;
  onUnlink: (linkId: string) => void;
};

export function LinksSection({
  grantId,
  obligations,
  links,
  onChanged,
  onUnlink,
}: Props): React.JSX.Element {
  const [adding, setAdding] = useState(false);
  const headingId = useId();
  const titleOf = (obligationId: string): string =>
    obligations.find((obligation) => obligation.obligationId === obligationId)?.payload.title ?? '';

  return (
    <section className="stack" aria-labelledby={headingId}>
      <h2 id={headingId}>{copy.detail.linksHeading}</h2>
      {links.length === 0 ? (
        <p>{copy.detail.noLinks}</p>
      ) : (
        <div className="table-scroll">
          <table className="ledger" aria-labelledby={headingId}>
            <thead>
              <tr>
                <th scope="col">{copy.detail.linkColumns.obligation}</th>
                <th scope="col">{copy.detail.linkColumns.type}</th>
                <th scope="col">{copy.detail.linkColumns.value}</th>
                <th scope="col">{copy.detail.linkColumns.action}</th>
              </tr>
            </thead>
            <tbody>
              {links.map((link) => {
                const reference = link.payload.label ?? link.payload.value;
                return (
                  <tr key={link.linkId}>
                    <td>{titleOf(link.obligationId)}</td>
                    <td>{copy.linkTypes[link.payload.type]}</td>
                    <td className="mono">{reference}</td>
                    <td>
                      <button
                        type="button"
                        className="button button-tertiary"
                        aria-label={copy.detail.unlinkFor(reference)}
                        onClick={() => {
                          onUnlink(link.linkId);
                        }}
                      >
                        {copy.detail.unlink}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {adding ? (
        <LinkForm
          grantId={grantId}
          obligations={obligations}
          onSaved={() => {
            setAdding(false);
            onChanged();
          }}
          onCancel={() => {
            setAdding(false);
          }}
        />
      ) : (
        <div className="stack-tight">
          <div>
            <button
              type="button"
              className="button button-secondary"
              disabled={obligations.length === 0}
              onClick={() => {
                setAdding(true);
              }}
            >
              <PlusIcon />
              {copy.detail.linkWork}
            </button>
          </div>
          {obligations.length === 0 ? (
            <p className="helper">{copy.detail.linkNeedsObligation}</p>
          ) : null}
        </div>
      )}
    </section>
  );
}
