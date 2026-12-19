import { shuffled } from '@conundrum/cipher-kit';

/** The letters as the Enigma's keyboard, lampboard and plugboard have them. */
export const QWERTZ = ['QWERTZUIO', 'ASDFGHJK', 'PYXCVBNML'];

/** Splits typed pairs on spaces and commas. It only tidies up: the server says what's wrong with a pair. */
export function parsePairs(text: string): string[] {
  return text
    .toUpperCase()
    .split(/[\s,]+/)
    .filter(Boolean);
}

/**
 * The pairs that a cable can be drawn for, with their place in the list. While someone types, the list can hold half
 * a pair, or a letter twice.
 */
export function plugged(pairs: readonly string[]): { pair: string; index: number }[] {
  const used = new Set<string>();
  return pairs
    .map((pair, index) => ({ pair, index }))
    .filter(({ pair: [a, b, ...rest] }) => {
      const fits = /[A-Z]/.test(a) && /[A-Z]/.test(b ?? '') && a !== b && !rest.length && !used.has(a) && !used.has(b);
      if (fits) {
        used.add(a).add(b);
      }
      return fits;
    });
}

/** Connects `count` pairs of these letters at random. */
export function randomPairs(letters: string, count: number): string[] {
  const order = shuffled(letters);
  return Array.from({ length: count }, (_, i) => order[2 * i] + order[2 * i + 1]);
}

/** Pulls the cable out of `letter`, if it has one. */
export function unplug(pairs: readonly string[], letter: string): string[] {
  return pairs.filter((pair) => !pair.includes(letter));
}

/** Runs a cable from `a` to `b`, pulling out any cable in either. Changes nothing when that would be one too many. */
export function connect(pairs: readonly string[], a: string, b: string, max: number): readonly string[] {
  const free = unplug(unplug(pairs, a), b);
  return a === b || free.length >= max ? pairs : [...free, a + b];
}
