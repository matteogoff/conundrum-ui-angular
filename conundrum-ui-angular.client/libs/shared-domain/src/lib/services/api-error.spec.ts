import { HttpErrorResponse } from '@angular/common/http';
import { describeApiError } from './api-error';

describe('describeApiError', () => {
  it('joins ValidationProblemDetails messages', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errors: { setting: ['Name is required.', 'Rotor 1 map is invalid.'] } },
    });

    expect(describeApiError(error, 'Failed.')).toBe('Name is required. Rotor 1 map is invalid.');
  });

  it('marks 404s', () => {
    expect(describeApiError(new HttpErrorResponse({ status: 404 }), 'Encode failed.')).toBe('Encode failed. (not found)');
  });

  it('falls back for anything else', () => {
    expect(describeApiError(new Error('network'), 'Failed.')).toBe('Failed.');
  });
});
