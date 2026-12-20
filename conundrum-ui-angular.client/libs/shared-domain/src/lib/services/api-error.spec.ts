import { HttpErrorResponse } from '@angular/common/http';
import { DescribedError, describeApiError } from './api-error';

describe('describeApiError', () => {
  it('joins ValidationProblemDetails messages', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { errors: { setting: ['Name is required.', 'Rotor 1 map is invalid.'] } },
    });

    expect(describeApiError(error, 'Failed.')).toBe('Name is required. Rotor 1 map is invalid.');
  });

  it('shows a ProblemDetails detail, such as the setting limit', () => {
    const error = new HttpErrorResponse({
      status: 409,
      error: { title: 'Setting limit reached', detail: 'You can store at most 50 cipher settings. Delete one to add another.' },
    });

    expect(describeApiError(error, 'Saving the setting failed.')).toBe(
      'You can store at most 50 cipher settings. Delete one to add another.',
    );
  });

  it('marks 404s', () => {
    expect(describeApiError(new HttpErrorResponse({ status: 404 }), 'Encode failed.')).toBe('Encode failed. (not found)');
  });

  it('falls back for anything else', () => {
    expect(describeApiError(new Error('network'), 'Failed.')).toBe('Failed.');
  });

  it('shows a message that was written for the user', () => {
    expect(describeApiError(new DescribedError("Cipher type 'X' isn't supported."), 'Failed.')).toBe("Cipher type 'X' isn't supported.");
  });
});
