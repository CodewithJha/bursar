import {
  CITATION_KEY_PATTERN,
  FIGURE_PATTERN,
  HEADING_LINE_PATTERN,
  LINE_PREFIX_PATTERN,
  SENTENCE_BOUNDARY_PATTERN,
} from '../config/constants';
import type { EvidencePack } from './evidence';

export type CitationRejection = 'unknown_citation' | 'missing_citation';

export interface RejectedSentence {
  sentence: string;
  reason: CitationRejection;
  /** Cited keys that are not in the evidence pack (unknown_citation only). */
  unknownKeys: string[];
}

export interface CitationCheck {
  valid: boolean;
  rejected: RejectedSentence[];
}

const keyPattern = (): RegExp => new RegExp(CITATION_KEY_PATTERN, 'g');

/** Unique cited keys in order of first appearance. */
export function extractCitations(text: string): string[] {
  return [...new Set([...text.matchAll(keyPattern())].flatMap((match) => match[1] ?? []))];
}

const sentencesOf = (text: string): string[] =>
  text
    .split(/\n+/)
    .filter((line) => !HEADING_LINE_PATTERN.test(line))
    .flatMap((line) => line.replace(LINE_PREFIX_PATTERN, '').split(SENTENCE_BOUNDARY_PATTERN))
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence !== '');

/**
 * Rejects sentences that cite a key outside the pack, and sentences with a figure but no citation.
 * A citation belongs before the sentence's closing punctuation: "Trained 12 coaches [PROJ-4]."
 */
export function validateCitations(
  text: string,
  pack: Pick<EvidencePack, 'allowedKeys'>,
): CitationCheck {
  const allowed = new Set(pack.allowedKeys);
  const rejected = sentencesOf(text).flatMap((sentence): RejectedSentence[] => {
    const keys = extractCitations(sentence);
    const unknownKeys = keys.filter((key) => !allowed.has(key));
    if (unknownKeys.length > 0) return [{ sentence, reason: 'unknown_citation', unknownKeys }];
    const hasFigure = FIGURE_PATTERN.test(sentence.replace(keyPattern(), ''));
    return keys.length === 0 && hasFigure
      ? [{ sentence, reason: 'missing_citation', unknownKeys: [] }]
      : [];
  });
  return { valid: rejected.length === 0, rejected };
}
