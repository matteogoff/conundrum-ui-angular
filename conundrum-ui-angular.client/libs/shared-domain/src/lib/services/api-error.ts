import { HttpErrorResponse } from '@angular/common/http';

/**
 * Turns an API failure into a user-facing message, surfacing the server's
 * ValidationProblemDetails errors (e.g. "Rotor 1 map must contain...") when present.
 */
export function describeApiError(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const errors = error.error?.errors as Record<string, string[]> | undefined;
    const messages = errors ? Object.values(errors).flat() : [];
    if (messages.length > 0) {
      return messages.join(' ');
    }
    if (error.status === 404) {
      return `${fallback} (not found)`;
    }
  }
  return fallback;
}
