import { EnigmaMachineSetting } from '@conundrum/shared-domain';

/** Historical Enigma I wirings used by the starter settings form. */
const ENIGMA_I_ROTORS = [
  { name: 'I', map: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notches: 'Q' },
  { name: 'II', map: 'AJDKSIRUXBLHWTMCQGZNPYFVOE', notches: 'E' },
  { name: 'III', map: 'BDFHJLCPRTXVZNYEIWGAKMUSQO', notches: 'V' },
];
const REFLECTOR_B = { name: 'B', map: 'YRUHQSLDPXNGOKMIEBFZCWVJAT' };

export interface EnigmaSettingForm {
  name: string;
  summary: string;
  /** One letter per rotor, e.g. "AAA". Missing letters default to A. */
  startingPositions: string;
  /** Space- or comma-separated pairs, e.g. "AB CD". */
  plugboard: string;
}

/**
 * Builds a three-rotor Enigma I setting (rotors I-II-III, reflector B) from the
 * starter form. The server validates the result; this only normalises input.
 */
export function buildEnigmaSetting(form: EnigmaSettingForm, today = new Date()): EnigmaMachineSetting {
  const positions = form.startingPositions.toUpperCase().replace(/[^A-Z]/g, '');
  return {
    date: today.toISOString().slice(0, 10),
    type: 'Enigma',
    name: form.name.trim(),
    summary: form.summary.trim() || undefined,
    bypassCharacters: ' -',
    rotors: ENIGMA_I_ROTORS.map((rotor, i) => ({
      ...rotor,
      startingPosition: positions[i] ?? 'A',
      ringSetting: 0,
    })),
    reflector: { ...REFLECTOR_B },
    plugboard: form.plugboard
      .toUpperCase()
      .split(/[\s,]+/)
      .filter((pair) => pair.length > 0),
  };
}
