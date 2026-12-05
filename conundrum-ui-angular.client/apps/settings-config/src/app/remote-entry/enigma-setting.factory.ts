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
  const positions = parsePositions(form.startingPositions);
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
    plugboard: parsePlugboard(form.plugboard),
  };
}

/** Fills the starter form from a stored setting, for editing it. */
export function toEnigmaSettingForm(setting: EnigmaMachineSetting): EnigmaSettingForm {
  return {
    name: setting.name,
    summary: setting.summary ?? '',
    startingPositions: setting.rotors.map((rotor) => rotor.startingPosition).join(''),
    plugboard: (setting.plugboard ?? []).join(' '),
  };
}

/**
 * Applies the starter form to a stored setting. Only the form's fields change:
 * the setting keeps its own rotors, reflector and bypass characters, so editing
 * (say) a one-rotor preset doesn't turn it into an Enigma I.
 */
export function applyEnigmaSettingForm<T extends EnigmaMachineSetting>(setting: T, form: EnigmaSettingForm): T {
  const positions = parsePositions(form.startingPositions);
  return {
    ...setting,
    name: form.name.trim(),
    summary: form.summary.trim() || undefined,
    rotors: setting.rotors.map((rotor, i) => ({ ...rotor, startingPosition: positions[i] ?? 'A' })),
    plugboard: parsePlugboard(form.plugboard),
  };
}

function parsePositions(input: string): string {
  return input.toUpperCase().replace(/[^A-Z]/g, '');
}

function parsePlugboard(input: string): string[] {
  return input
    .toUpperCase()
    .split(/[\s,]+/)
    .filter((pair) => pair.length > 0);
}
