import { EnigmaCatalog, EnigmaModel } from '../models/enigma-catalog';
import { EnigmaKeyStep } from '../models/enigma-keys';

/** Data as the API sends it, for the tests and the standalone preview. A small part of the real catalog. */
const enigmaI: EnigmaModel = {
  id: 'EnigmaI',
  name: 'Enigma I',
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
  ],
  reflectorSettable: false,
  hasPlugboard: true,
  maxPlugPairs: 13,
};

/** The commercial Enigma K: its reflector can be set, and it has no plugboard. */
const enigmaK: EnigmaModel = {
  id: 'K',
  name: 'Enigma K',
  rotorSlots: 3,
  rotors: [
    { name: 'I', wiring: 'LPGSZMHAEOQKVXRFYBUTNICJDW', turnovers: 'Y' },
    { name: 'II', wiring: 'SLVGBTFXJQOHEWIRZYAMKPCNDU', turnovers: 'E' },
    { name: 'III', wiring: 'CJGDPSHKTURAWZXFMYNQOBVLIE', turnovers: 'N' },
  ],
  greekWheels: [],
  reflectors: [{ name: 'K', wiring: 'IMETCGFRAYSQBZXWLHKDVUPOJN', rewirable: false }],
  reflectorSettable: true,
  hasPlugboard: false,
  maxPlugPairs: 0,
};

export const sampleCatalog: EnigmaCatalog = { models: [enigmaI, enigmaK] };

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
