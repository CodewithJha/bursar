import { router } from '@forge/bridge';
import { useId, useState } from 'react';
import {
  buildReportPackRequestSchema,
  type Grant,
  type PublishResult,
  type ReportPack,
} from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Callout } from '../../design/Callout';
import { Field } from '../../design/Field';
import { request } from '../../lib/api';
import { errorText } from '../../lib/errors';
import { EvidenceSeal } from '../../three/EvidenceSeal';
import { validate, type FieldErrors } from '../../lib/form';
import './report.css';

type Props = { grant: Grant };
type Built = { pack: ReportPack; warnings: string[] };
type Busy = 'build' | 'publish' | null;

const text = copy.report;

function PackPreview({ built }: { built: Built }): React.JSX.Element {
  const { pack } = built.pack;
  const headingId = useId();
  return (
    <div className="stack">
      <h3 id={headingId}>{text.previewHeading}</h3>
      {built.warnings.map((warning) => (
        <Callout key={warning} tone="warning" lead={text.note}>
          {warning}
        </Callout>
      ))}
      {pack.items.length === 0 ? (
        <p>{text.noItems}</p>
      ) : (
        <div className="table-scroll">
          <table className="ledger" aria-labelledby={headingId}>
            <thead>
              <tr>
                <th scope="col">{text.columns.obligation}</th>
                <th scope="col">{text.columns.target}</th>
                <th scope="col" className="num">
                  {text.columns.completed}
                </th>
                <th scope="col">{text.columns.issues}</th>
              </tr>
            </thead>
            <tbody>
              {pack.items.map((item) => (
                <tr key={item.obligationId}>
                  <th scope="row">{item.title}</th>
                  <td>
                    {item.target === undefined
                      ? ''
                      : `${String(item.target)} ${item.unit ?? ''}`.trim()}
                  </td>
                  <td className="num">{item.completed.length}</td>
                  <td className="mono">
                    {item.completed.length === 0
                      ? text.noIssues
                      : item.completed.map(({ key }) => key).join(', ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <h3>{text.gapsHeading}</h3>
      {pack.gaps.length === 0 ? (
        <p>{text.noGaps}</p>
      ) : (
        <ul className="reasons">
          {pack.gaps.map((gap) => (
            <li key={gap.obligationId}>{text.gap(gap.title, gap.completed, gap.target)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Outcome({ result }: { result: PublishResult }): React.JSX.Element {
  if (result.status === 'rejected') {
    return (
      <Callout tone="error" lead={text.rejectedLead}>
        {text.rejected}
        <ul>
          {result.rejected.map(({ sentence }) => (
            <li key={sentence}>{sentence}</li>
          ))}
        </ul>
      </Callout>
    );
  }
  const { confluenceUrl, citationCount, gapsCount } = result.reportRun.payload;
  return (
    <p role="status">
      {text.published(citationCount, gapsCount)}{' '}
      {confluenceUrl ? (
        <a
          href={confluenceUrl}
          onClick={(event) => {
            event.preventDefault();
            void router.open(confluenceUrl);
          }}
        >
          {text.openPage}
        </a>
      ) : null}
    </p>
  );
}

/** Period picker, evidence pack preview and publish for one grant. */
export function ReportPanel({ grant }: Props): React.JSX.Element {
  const { grantId, payload } = grant;
  const [period, setPeriod] = useState({
    periodStart: payload.periodStart,
    periodEnd: payload.periodEnd,
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState<Busy>(null);
  const [built, setBuilt] = useState<Built | null>(null);
  const [outcome, setOutcome] = useState<PublishResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const headingId = useId();

  const change = (name: keyof typeof period, value: string): void => {
    setPeriod((previous) => ({ ...previous, [name]: value }));
    setBuilt(null);
    setOutcome(null);
  };
  const run = async (kind: Exclude<Busy, null>, action: () => Promise<void>): Promise<void> => {
    const checked = validate(buildReportPackRequestSchema, { grantId, ...period });
    setErrors(checked.ok ? {} : checked.errors);
    if (!checked.ok) return;
    setBusy(kind);
    setFailure(null);
    try {
      await action();
    } catch (error) {
      setFailure(errorText(error));
    } finally {
      setBusy(null);
    }
  };
  const build = (): Promise<void> =>
    run('build', async () => {
      const { data, warnings } = await request('buildReportPack', { grantId, ...period });
      setBuilt({ pack: data, warnings });
      setOutcome(null);
    });
  const publish = (): Promise<void> =>
    run('publish', async () => {
      setOutcome((await request('publishReport', { grantId, ...period })).data);
    });
  const canPublish = built !== null && built.pack.pack.items.length > 0 && payload.sourcePageId;

  return (
    <section className="stack" aria-labelledby={headingId}>
      <h2 id={headingId}>{text.heading}</h2>
      <p className="helper">{text.intro}</p>
      <div className="period">
        <Field label={text.periodStart} error={errors['periodStart']}>
          {(a) => (
            <input
              {...a}
              type="date"
              value={period.periodStart}
              onChange={(event) => {
                change('periodStart', event.target.value);
              }}
            />
          )}
        </Field>
        <Field label={text.periodEnd} error={errors['periodEnd']}>
          {(a) => (
            <input
              {...a}
              type="date"
              value={period.periodEnd}
              onChange={(event) => {
                change('periodEnd', event.target.value);
              }}
            />
          )}
        </Field>
        <button
          type="button"
          className="button button-secondary"
          disabled={busy !== null}
          onClick={() => void build()}
        >
          {busy === 'build' ? text.building : text.build}
        </button>
      </div>
      {failure ? (
        <Callout tone="error" lead={copy.form.errorLead}>
          {failure}
        </Callout>
      ) : null}
      {built ? (
        <EvidenceSeal
          gaps={built.pack.pack.gaps.length}
          published={outcome !== null && outcome.status !== 'rejected'}
        />
      ) : null}
      {built ? <PackPreview built={built} /> : null}
      {built && !payload.sourcePageId ? <p className="helper">{text.needsSourcePage}</p> : null}
      {canPublish ? (
        <div>
          <button
            type="button"
            className="button button-primary"
            disabled={busy !== null}
            onClick={() => void publish()}
          >
            {busy === 'publish' ? text.publishing : text.publish}
          </button>
        </div>
      ) : null}
      {outcome ? <Outcome result={outcome} /> : null}
    </section>
  );
}
