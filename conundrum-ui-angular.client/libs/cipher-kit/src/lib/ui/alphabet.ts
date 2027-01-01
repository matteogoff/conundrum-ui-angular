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

/**
 * The alphabet a keyword makes: its letters once each, then the rest in order. It only fills in a field for the user,
 * who could have typed it (U-4); the server checks the alphabet like any other.
 */
export function keywordAlphabet(keyword: string): string {
  return [...new Set(keyword.toUpperCase().replace(/[^A-Z]/g, '') + ALPHABET)].join('');
}

/** The letters A-Z that `letters` lacks. Twenty-six characters lack one whenever they repeat a letter or have another character. */
export function missingLetters(letters: string): string {
  return [...ALPHABET].filter((letter) => !letters.includes(letter)).join('');
}

/** Today as `yyyy-MM-dd`, for a new setting's `date`. */
export function today(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}
