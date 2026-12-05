import { HttpErrorResponse } from '@angular/common/http';

/**
 * Turns an API failure into a user-facing message, surfacing the server's
 * ValidationProblemDetails errors (e.g. "Rotor 1 map must contain...") or a
 * ProblemDetails `detail` (e.g. the per-user setting limit) when present.
 */
export function describeApiError(error: unknown, fallback: string): string {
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
