import { HttpErrorResponse } from '@angular/common/http';

/**
 * A failure the client found itself, with a message that is already written for the user, e.g. "Cipher type 'X' isn't
 * supported in this version." {@link describeApiError} shows it as it is.
 */
export class DescribedError extends Error {}

/**
 * Turns an API failure into a user-facing message, surfacing the server's
 * ValidationProblemDetails errors (e.g. "Rotor 1 map must contain...") or a
 * ProblemDetails `detail` (e.g. the per-user setting limit) when present.
 * Any other error gets the fallback, because its message wasn't written to be read by the user.
 */
export function describeApiError(error: unknown, fallback: string): string {
  if (error instanceof DescribedError) {
    return error.message;
  }
  if (error instanceof HttpErrorResponse) {
    const errors = error.error?.errors as Record<string, string[]> | undefined;
    const messages = errors ? Object.values(errors).flat() : [];
    if (messages.length > 0) {
      return messages.join(' ');
    }
    const detail = error.error?.detail;
    if (typeof detail === 'string' && detail.length > 0) {
      return detail;
    }
    if (error.status === 404) {
      return `${fallback} (not found)`;
    }
  }
  return fallback;
}
