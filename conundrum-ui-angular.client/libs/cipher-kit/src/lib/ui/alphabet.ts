export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The letter at `index`, wrapping at either end: 0 is A, and so is 26. */
export function letterAt(index: number): string {
  return ALPHABET[((index % 26) + 26) % 26];
}

/** Two digits from 01, as rings are marked: index 0 is "01". */
export function ringNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

/** The letters in a random order. They end up in keys, so they're drawn from the browser's secure random numbers. */
export function shuffled(letters: string): string[] {
  const result = [...letters];
  const random = crypto.getRandomValues(new Uint32Array(result.length));
  for (let i = result.length - 1; i > 0; i--) {
    const j = random[i] % (i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Today as `yyyy-MM-dd`, for a new setting's `date`. */
export function today(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}
