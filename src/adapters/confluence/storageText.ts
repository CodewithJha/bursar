import {
  ANY_TAG_PATTERN,
  BLOCK_TAG_PATTERN,
  CDATA_MARKER_PATTERN,
  DECIMAL_RADIX,
  HEX_RADIX,
  MAX_CODE_POINT,
  NAMED_ENTITIES,
  NAMED_ENTITY_PATTERN,
  NUMERIC_ENTITY_PATTERN,
} from '../../config/constants';

function decodeEntities(text: string): string {
  return text
    .replace(NUMERIC_ENTITY_PATTERN, (match, code: string) => {
      const point =
        code.startsWith('x') || code.startsWith('X')
          ? parseInt(code.slice(1), HEX_RADIX)
          : parseInt(code, DECIMAL_RADIX);
      return Number.isInteger(point) && point <= MAX_CODE_POINT
        ? String.fromCodePoint(point)
        : match;
    })
    .replace(NAMED_ENTITY_PATTERN, (_, name: keyof typeof NAMED_ENTITIES) => NAMED_ENTITIES[name]);
}

/** Plain text of a Confluence storage-format body: block tags become line breaks, other markup is dropped. */
export function storageToText(storage: string): string {
  const withBreaks = storage.replace(BLOCK_TAG_PATTERN, '\n').replace(CDATA_MARKER_PATTERN, '');
  return decodeEntities(withBreaks.replace(ANY_TAG_PATTERN, ''))
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '')
    .join('\n');
}
