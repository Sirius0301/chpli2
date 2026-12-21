import type { TFunction } from 'i18next';
import { ApiError } from '../api';

/** Maps stable API error codes onto translated UI copy. */
export function translatedError(error: unknown, t: TFunction): string {
  const code = error instanceof ApiError ? error.errorCode : 'UNKNOWN';
  return t(`error.${code}`, { defaultValue: t('error.UNKNOWN') });
}
