import { WritableSignal, linkedSignal } from '@angular/core';

/**
 * The text of a field that edits a parsed value. It follows the value, except that what the user typed stays as typed
 * while it still parses to that value: typing "ab," must not turn into "AB" under the caret.
 *
 * @param canonical The value written out, e.g. `"AB CD"`.
 * @param normalize Writes typed text out the same way.
 */
export function keptText(canonical: () => string, normalize: (text: string) => string): WritableSignal<string> {
  return linkedSignal<string, string>({
    source: canonical,
    computation: (value, previous) => (previous && normalize(previous.value) === value ? previous.value : value),
  });
}
