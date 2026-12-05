import { saveGrantInputSchema, type Grant } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { Field } from '../../design/Field';
import { FormFrame } from '../../design/FormFrame';
import { request } from '../../lib/api';
import { minorDigits, toMinor } from '../../lib/format';
import { omitBlank, useForm } from '../../lib/form';
import { useLocale } from '../../lib/locale';

type Props = { grant?: Grant | undefined; onSaved: (grant: Grant) => void; onCancel: () => void };

const CURRENCY_CODE = /^[A-Z]{3}$/;
const BASE = 10;

/** Minor units back to the whole-unit text a person types. */
function toMajorText({ amountMinor, currency }: Grant['payload'], locale: string): string {
  return String(amountMinor / BASE ** minorDigits(currency, locale));
}

export function GrantForm({ grant, onSaved, onCancel }: Props): React.JSX.Element {
  const locale = useLocale();
  const labels = copy.form.grant;
  const payload = grant?.payload;
  const form = useForm({
    initial: {
      funder: payload?.funder ?? '',
      title: payload?.title ?? '',
      amountMinor: payload ? toMajorText(payload, locale) : '',
      currency: payload?.currency ?? '',
      periodStart: payload?.periodStart ?? '',
      periodEnd: payload?.periodEnd ?? '',
      sourcePageId: payload?.sourcePageId ?? '',
    },
    schema: saveGrantInputSchema,
    toInput: (values): unknown => {
      const currency = values.currency.trim().toUpperCase();
      const amount = values.amountMinor.trim() === '' ? Number.NaN : Number(values.amountMinor);
      return omitBlank({
        ...values,
        currency,
        amountMinor: CURRENCY_CODE.test(currency) ? toMinor(amount, currency, locale) : amount,
        grantId: grant?.grantId,
      });
    },
    save: async (input) => (await request('saveGrant', input)).data,
    onSaved,
  });

  return (
    <FormFrame
      heading={grant ? labels.editHeading : labels.newHeading}
      form={form}
      onCancel={onCancel}
    >
      <Field label={labels.funder} error={form.errors.funder}>
        {(a) => <input {...a} {...form.input('funder')} autoComplete="off" />}
      </Field>
      <Field label={labels.title} error={form.errors.title}>
        {(a) => <input {...a} {...form.input('title')} autoComplete="off" />}
      </Field>
      <Field label={labels.amountMinor} helper={labels.amountHelp} error={form.errors.amountMinor}>
        {(a) => <input {...a} {...form.input('amountMinor')} inputMode="decimal" />}
      </Field>
      <Field label={labels.currency} helper={labels.currencyHelp} error={form.errors.currency}>
        {(a) => <input {...a} {...form.input('currency')} maxLength={3} autoComplete="off" />}
      </Field>
      <Field label={labels.periodStart} error={form.errors.periodStart}>
        {(a) => <input {...a} {...form.input('periodStart')} type="date" />}
      </Field>
      <Field label={labels.periodEnd} error={form.errors.periodEnd}>
        {(a) => <input {...a} {...form.input('periodEnd')} type="date" />}
      </Field>
      <Field
        label={labels.sourcePageId}
        helper={labels.sourcePageIdHelp}
        error={form.errors.sourcePageId}
      >
        {(a) => (
          <input {...a} {...form.input('sourcePageId')} inputMode="numeric" autoComplete="off" />
        )}
      </Field>
    </FormFrame>
  );
}
