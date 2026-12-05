import { z } from 'zod';
import { CURRENCY_PATTERN, LIMITS } from '../config/constants';

export const idSchema = z.uuid();
export const isoDateSchema = z.iso.date();
export const isoTimestampSchema = z.iso.datetime();
/** Older versions are accepted on read and upgraded lazily (see storage migrations). */
export const schemaVersionSchema = z.number().int().min(1);
export const titleSchema = z.string().trim().min(1).max(LIMITS.titleChars);
export const textSchema = z.string().trim().min(1).max(LIMITS.textChars);
export const currencySchema = z.string().regex(CURRENCY_PATTERN);
export const pageIdSchema = z.string().min(1).max(LIMITS.idChars);
