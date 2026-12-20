import { CaesarCatalog } from '../models/caesar';

/** The catalog as the API sends it, for the tests and the standalone preview. */
export const sampleCatalog: CaesarCatalog = {
  presets: [
    {
      name: 'Classic Caesar',
      description: 'Every letter is shifted by 3, as Julius Caesar did.',
      map: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      startingPosition: 'D',
      step: 0,
    },
    {
      name: 'Identity',
      description: 'The plain alphabet. The first letter is shifted by 1, the next by 2, and so on.',
      map: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      startingPosition: 'A',
      step: 1,
    },
    {
      name: 'Trithemius',
      description: "The plain alphabet, but the first letter isn't shifted: the tabula recta of 1508.",
      map: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      startingPosition: 'Z',
      step: 1,
    },
    {
      name: 'Reversed',
      description: 'The alphabet backwards, moving on by one before every letter.',
      map: 'ZYXWVUTSRQPONMLKJIHGFEDCBA',
      startingPosition: 'A',
      step: 1,
    },
  ],
  multipliers: [
    { multiplier: 1, map: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' },
    { multiplier: 5, map: 'AFKPUZEJOTYDINSXCHMRWBGLQV' },
  ],
};
