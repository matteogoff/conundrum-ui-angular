import { VigenereCatalog } from '../models/vigenere';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The catalog as the API sends it, for the tests and the standalone preview. */
export const sampleCatalog: VigenereCatalog = {
  maxKeyLength: 40,
  variants: [
    {
      id: 'Vigenere',
      name: 'Vigenère',
      description: 'Each letter of the key shifts one letter of the message, then the key starts again.',
      keyCharacters: LETTERS,
      exampleKey: 'LEMON',
      reciprocal: false,
    },
    {
      id: 'Gronsfeld',
      name: 'Gronsfeld',
      description: 'A Vigenère whose key is a number: each digit is a shift from 0 to 9.',
      keyCharacters: '0123456789',
      exampleKey: '31415',
      reciprocal: false,
    },
    {
      id: 'Beaufort',
      name: 'Beaufort',
      description: 'Subtracts each letter from the key. The same steps encrypt and decrypt.',
      keyCharacters: LETTERS,
      exampleKey: 'FORTIFICATION',
      reciprocal: true,
    },
    {
      id: 'VariantBeaufort',
      name: 'Variant Beaufort',
      description: 'Subtracts the key from each letter: a Vigenère run backwards.',
      keyCharacters: LETTERS,
      exampleKey: 'APPLE',
      reciprocal: false,
    },
    {
      id: 'Autokey',
      name: 'Autokey',
      description: 'After the key, the message itself is the key, so the key never repeats.',
      keyCharacters: LETTERS,
      exampleKey: 'QUEENLY',
      reciprocal: false,
    },
  ],
};
