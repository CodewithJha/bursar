import { saveLinkInputSchema, type Obligation } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Field } from '../../design/Field';
import { FormFrame } from '../../design/FormFrame';
import { request } from '../../lib/api';
import { omitBlank, useForm } from '../../lib/form';
import { DEFAULT_LINK_TYPE, LINK_TYPE_LIST } from './kinds';

type Props = {
  grantId: string;
  obligations: Obligation[];
  onSaved: () => void;
  onCancel: () => void;
};

export function LinkForm({ grantId, obligations, onSaved, onCancel }: Props): React.JSX.Element {
  const labels = copy.form.link;
  const form = useForm({
    initial: {
      obligationId: obligations[0]?.obligationId ?? '',
      type: DEFAULT_LINK_TYPE,
      value: '',
      label: '',
    },
    schema: saveLinkInputSchema,
    toInput: (values): unknown => omitBlank({ ...values, grantId }),
    save: async (input) => (await request('linkWork', input)).data,
    onSaved,
  });

  return (
    <FormFrame heading={labels.heading} form={form} onCancel={onCancel}>
      <Field label={labels.obligationId} error={form.errors.obligationId}>
        {(a) => (
          <select {...a} {...form.input('obligationId')}>
            {obligations.map((obligation) => (
              <option key={obligation.obligationId} value={obligation.obligationId}>
                {obligation.payload.title}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={labels.type} error={form.errors.type}>
        {(a) => (
          <select {...a} {...form.input('type')}>
            {LINK_TYPE_LIST.map((type) => (
              <option key={type} value={type}>
                {copy.linkTypes[type]}
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label={labels.value} error={form.errors.value}>
        {(a) => <input {...a} {...form.input('value')} autoComplete="off" spellCheck={false} />}
      </Field>
      <Field label={labels.label} helper={labels.labelHelp} error={form.errors.label}>
        {(a) => <input {...a} {...form.input('label')} autoComplete="off" />}
      </Field>
    </FormFrame>
  );
}
