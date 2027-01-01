import { VigenereCatalog } from '../models/vigenere';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The catalog as the API sends it, for the tests and the standalone preview. */
export const sampleCatalog: VigenereCatalog = {
  about: {
    summary: 'A key word changes the shift with every letter.',
    description:
      'A Vigenère cipher is a Caesar cipher whose shift changes with every letter. Each letter of a key word is one shift, and the word repeats. Giovan Battista Bellaso described it in 1553, and it was later credited to Blaise de Vigenère. For three centuries nobody published a way to break it. In 1863 Friedrich Kasiski showed that repeats in the ciphertext give away the length of the key.',
  },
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
    {
      id: 'Porta',
      name: 'Porta',
      description: 'Each pair of key letters swaps the two halves of the alphabet a different way. The same steps encrypt and decrypt.',
      keyCharacters: LETTERS,
      exampleKey: 'PORTA',
      reciprocal: true,
      exampleAlphabet: null,
    },
    {
      id: 'QuagmireIII',
      name: 'Quagmire III',
      description: 'A Vigenère that counts along a mixed alphabet instead of A to Z. The Kryptos sculpture uses this one.',
      keyCharacters: LETTERS,
      exampleKey: 'PALIMPSEST',
      reciprocal: false,
      exampleAlphabet: 'KRYPTOSABCDEFGHIJLMNQUVWXZ',
    },
  ],
};
