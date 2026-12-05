import { saveObligationInputSchema } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Field } from '../../design/Field';
import { FormFrame } from '../../design/FormFrame';
import { request } from '../../lib/api';
import { omitBlank, useForm } from '../../lib/form';
import { DEFAULT_KIND, OBLIGATION_KIND_LIST } from './kinds';

type Props = { grantId: string; onSaved: () => void; onCancel: () => void };

export function ObligationForm({ grantId, onSaved, onCancel }: Props): React.JSX.Element {
  const labels = copy.form.obligation;
  const form = useForm({
    initial: {
      kind: DEFAULT_KIND,
      title: '',
      dueDate: '',
      target: '',
      unit: '',
      description: '',
    },
    schema: saveObligationInputSchema,
    toInput: (values): unknown =>
      omitBlank({
        ...values,
        grantId,
        target: values.target.trim() === '' ? '' : Number(values.target),
      }),
    save: async (input) => (await request('saveObligation', input)).data,
    onSaved,
  });

  return (
    <FormFrame heading={labels.heading} form={form} onCancel={onCancel}>
      <Field label={labels.kind} error={form.errors.kind}>
        {(a) => (
          <select {...a} {...form.input('kind')}>
            {OBLIGATION_KIND_LIST.map((kind) => (
              <option key={kind} value={kind}>
                {copy.kinds[kind]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={labels.title} error={form.errors.title}>
        {(a) => <input {...a} {...form.input('title')} autoComplete="off" />}
      </Field>
      <Field label={labels.dueDate} helper={labels.dueHelp} error={form.errors.dueDate}>
        {(a) => <input {...a} {...form.input('dueDate')} type="date" />}
      </Field>
      <Field label={labels.target} error={form.errors.target}>
        {(a) => <input {...a} {...form.input('target')} type="number" min="0" step="any" />}
      </Field>
      <Field label={labels.unit} error={form.errors.unit}>
        {(a) => <input {...a} {...form.input('unit')} autoComplete="off" />}
      </Field>
      <div className="wide">
        <Field label={labels.description} error={form.errors.description}>
          {(a) => <textarea {...a} {...form.input('description')} />}
        </Field>
      </div>
    </FormFrame>
  );
}
