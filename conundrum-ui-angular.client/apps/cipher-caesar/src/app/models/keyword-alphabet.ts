import { ALPHABET } from '@conundrum/cipher-kit';

/**
 * The alphabet a keyword makes: its letters once each, then the rest in order. It only fills in the map for the user,
 * who could have typed it (U-4); the server checks the map like any other.
 */
export function keywordAlphabet(keyword: string): string {
  return [...new Set(keyword.toUpperCase().replace(/[^A-Z]/g, '') + ALPHABET)].join('');
}
