import type { GrantHealth } from '../../../../src/contracts';
import { copy } from '../../copy/en';
import { formatPercent } from '../../lib/format';

type Reason = GrantHealth['health']['reasons'][number];

/** The gap is a ratio; every other value is a plain count of days or items. */
export function reasonText({ code, value }: Reason, locale: string): string {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const amount = value ?? 0;
  const text =
    code === 'behind_schedule' ? formatPercent(Math.abs(amount), locale) : number.format(amount);
  return copy.reasons[code](text);
}
