import { CaesarCatalog } from '../models/caesar';

/** The catalog as the API sends it, for the tests and the standalone preview. */
export const sampleCatalog: CaesarCatalog = {
  presets: [
    {
      name: 'Identity',
      description: 'The plain alphabet. The first letter is shifted by 1, the next by 2, and so on.',
      map: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      startingPosition: 'A',
    },
    {
      name: 'Trithemius',
      description: "The plain alphabet, but the first letter isn't shifted: the tabula recta of 1508.",
      map: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      startingPosition: 'Z',
    },
    {
      name: 'Reversed',
      description: 'The alphabet backwards.',
      map: 'ZYXWVUTSRQPONMLKJIHGFEDCBA',
      startingPosition: 'A',
    },
  ],
};
