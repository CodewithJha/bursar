import { ISSUE_KEY_PATTERN, LIMITS } from '../../config/constants';
import { AppError } from '../../config/errors';
import { ERROR_CODES } from '../../config/keys';
import { ERROR_MESSAGES } from '../../config/messages';
import type { Link } from '../../contracts';

const quote = (value: string): string => `"${value.replace(/["\\]/g, '\\$&')}"`;

function invalid(field: string): AppError {
  return new AppError(ERROR_CODES.validationFailed, ERROR_MESSAGES[ERROR_CODES.validationFailed], {
    fields: [field],
  });
}

/** The only place JQL is assembled. Keys are pattern-checked and quoted; user JQL is length-capped and parenthesised. */
export function buildJql({ type, value }: Link['payload']): string {
  if (type === 'jql') {
    if (value.length > LIMITS.maxJqlChars) throw invalid('value');
    return `(${value})`;
  }
  if (!ISSUE_KEY_PATTERN.test(value)) throw invalid('value');
  return `${type === 'issue' ? 'issuekey' : 'parent'} = ${quote(value)}`;
}
