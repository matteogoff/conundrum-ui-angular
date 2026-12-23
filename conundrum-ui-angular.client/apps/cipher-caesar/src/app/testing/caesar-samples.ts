import { CaesarCatalog } from '../models/caesar';

/** The catalog as the API sends it, for the tests and the standalone preview. */
export const sampleCatalog: CaesarCatalog = {
  about: {
    summary: 'Moves every letter a fixed number of places along the alphabet.',
    description:
      'A Caesar cipher moves every letter the same number of places along the alphabet. Julius Caesar used a shift of three when a letter had to stay secret. It is easy to break: there are only 25 shifts to try, and the most common letter gives the shift away. A mixed alphabet, and a shift that moves with every letter, were early attempts to fix that. This form offers both.',
  },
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
