import { EnigmaCatalog, EnigmaModel } from '../models/enigma-catalog';
import { EnigmaKeyStep } from '../models/enigma-keys';

/** Data as the API sends it, for the tests and the standalone preview. A small part of the real catalog. */
const enigmaI: EnigmaModel = {
  id: 'EnigmaI',
  name: 'Enigma I',
  group: 'Army and Air Force',
  note: '1932–45. The Air Force added the UKW-D and the Uhr in 1944.',
  entryWheel: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  stepping: 'Lever',
  rotorSlots: 3,
  rotors: [
    { name: 'I', wiring: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', turnovers: 'Q' },
    { name: 'II', wiring: 'AJDKSIRUXBLHWTMCQGZNPYFVOE', turnovers: 'E' },
    { name: 'III', wiring: 'BDFHJLCPRTXVZNYEIWGAKMUSQO', turnovers: 'V' },
    { name: 'IV', wiring: 'ESOVPZJAYQUIRHXLNFTGKDCMWB', turnovers: 'J' },
    { name: 'V', wiring: 'VZBRGITYUPSDNHLXAWMJQOFECK', turnovers: 'Z' },
  ],
  greekWheels: [],
  reflectors: [
    { name: 'A', wiring: 'EJMZALYXVBWFCRQUONTSPIKHGD', rewirable: false },
    { name: 'B', wiring: 'YRUHQSLDPXNGOKMIEBFZCWVJAT', rewirable: false },
    { name: 'C', wiring: 'FVPJIAOYEDRZXWGCTKUQSBNMHL', rewirable: false },
    { name: 'D', wiring: '', rewirable: true },
  ],
  reflectorSettable: false,
  reflectorDriven: false,
  notchOnBody: false,
  hasPlugboard: true,
  maxPlugPairs: 13,
  uhrAllowed: true,
};

/** The U-boats' M4: a Greek wheel beside a thin reflector, or the UKW-D in the place of both. */
const enigmaM4: EnigmaModel = {
  ...enigmaI,
  id: 'M4',
  name: 'Enigma M4',
  group: 'Navy',
  note: 'U-boats, from 1942. A Greek wheel beside a thin reflector.',
  rotors: [
    ...enigmaI.rotors,
    { name: 'VI', wiring: 'JPGVOUMFYQBENHZRDKASXLICTW', turnovers: 'ZM' },
    { name: 'VII', wiring: 'NZJHGRCXMYSWBOUFAIVLPEKQDT', turnovers: 'ZM' },
    { name: 'VIII', wiring: 'FKQHTLXOCBJSPDZRAMEWNIUYGV', turnovers: 'ZM' },
  ],
  greekWheels: [
    { name: 'Beta', wiring: 'LEYJVCNIXWPBQMDRTAKZGFUHOS', turnovers: '' },
    { name: 'Gamma', wiring: 'FSOKANUERHMBTIYCWLQPZXVGJD', turnovers: '' },
  ],
  reflectors: [
    { name: 'B-thin', wiring: 'ENKQAUYWJICOPBLMDXZVFTHRGS', rewirable: false },
    { name: 'C-thin', wiring: 'RDOBJNTKVEHMLFCWZAXGYIPSUQ', rewirable: false },
    { name: 'D', wiring: '', rewirable: true },
  ],
  uhrAllowed: false,
};

/** The commercial Enigma K: its reflector can be set, and it has no plugboard. */
const enigmaK: EnigmaModel = {
  id: 'K',
  name: 'Enigma K',
  group: 'Commercial',
  note: '1927. As the D, with the notch on the letter ring.',
  entryWheel: 'QWERTZUIOASDFGHJKPYXCVBNML',
  stepping: 'Lever',
  rotorSlots: 3,
  rotors: [
    { name: 'I', wiring: 'LPGSZMHAEOQKVXRFYBUTNICJDW', turnovers: 'Y' },
    { name: 'II', wiring: 'SLVGBTFXJQOHEWIRZYAMKPCNDU', turnovers: 'E' },
    { name: 'III', wiring: 'CJGDPSHKTURAWZXFMYNQOBVLIE', turnovers: 'N' },
  ],
  greekWheels: [],
  reflectors: [{ name: 'UKW', wiring: 'IMETCGFRAYSQBZXWLHKDVUPOJN', rewirable: false }],
  reflectorSettable: true,
  reflectorDriven: false,
  notchOnBody: false,
  hasPlugboard: false,
  maxPlugPairs: 0,
  uhrAllowed: false,
};

export const sampleCatalog: EnigmaCatalog = {
  about: {
    summary: 'A rotor machine that rewires itself after every key.',
    description:
      "An Enigma sends each letter through a plugboard, three or four wired rotors and a reflector. The rotors turn with every key, so the wiring keeps changing. Germany's armed forces used it through the Second World War. Polish mathematicians first broke it in 1932, and Bletchley Park read it during the war. Its weakness is that a letter never comes out as itself.",
  },
  models: [enigmaI, enigmaM4, enigmaK],
  uhr: {
    positions: 40,
    cables: 10,
    tensCode: ['ABCDEF', 'GHIJKLM', 'NOPQRS', 'TUVWXYZ'],
    unitsCode: ['ABC', 'DE', 'FGH', 'IJ', 'KLM', 'NO', 'PQR', 'ST', 'UVW', 'XYZ'],
  },
  ukwD: { pairCount: 12, fixedPair: 'JY' },
};

/** The first A typed on an Enigma I: rotors I II III, reflector B, rings A, from AAA. It becomes B. */
export const sampleStep: EnigmaKeyStep = {
  input: 'A',
  output: 'B',
  positions: 'AAB',
  reflectorPosition: null,
  steppedRotors: [2],
  doubleStep: false,
  reflectorStepped: false,
  path: [
    { part: 'Plugboard', name: 'Plugboard', slot: null, letter: 'A', returning: false },
    { part: 'EntryWheel', name: 'ETW', slot: null, letter: 'A', returning: false },
    { part: 'Rotor', name: 'III', slot: 2, letter: 'C', returning: false },
    { part: 'Rotor', name: 'II', slot: 1, letter: 'D', returning: false },
    { part: 'Rotor', name: 'I', slot: 0, letter: 'F', returning: false },
    { part: 'Reflector', name: 'B', slot: null, letter: 'S', returning: false },
    { part: 'Rotor', name: 'I', slot: 0, letter: 'S', returning: true },
    { part: 'Rotor', name: 'II', slot: 1, letter: 'E', returning: true },
    { part: 'Rotor', name: 'III', slot: 2, letter: 'B', returning: true },
    { part: 'EntryWheel', name: 'ETW', slot: null, letter: 'B', returning: true },
    { part: 'Plugboard', name: 'Plugboard', slot: null, letter: 'B', returning: true },
  ],
};
