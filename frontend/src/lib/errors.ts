import { copy } from '../copy/en';
import { ApiError } from './api';

/** User-safe text for any failed call. */
export function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : copy.errors.unavailable;
}
