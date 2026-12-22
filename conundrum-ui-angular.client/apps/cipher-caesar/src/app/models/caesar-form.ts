import { ALPHABET } from '@conundrum/cipher-kit';
import { CaesarPreset, CaesarSetting, stepOf } from './caesar';

/** What a closed section of the form says about its part of the setting (D-10). */
export interface SectionLine {
  text: string;
  /** Whether the text names something that isn't the default. */
  changed: boolean;
}

/** How much of a mixed map a closed section shows. */
const MAP_LETTERS_SHOWN = 14;

/**
 * The ready-made cipher the setting is: the first with the same map, starting position and step. There is none once
 * any of the three is changed.
 */
export function matchingPreset(
  setting: Pick<CaesarSetting, 'map' | 'startingPosition' | 'step'>,
  presets: readonly CaesarPreset[],
): CaesarPreset | undefined {
  return presets.find(
    (preset) => preset.map === setting.map && preset.startingPosition === setting.startingPosition && stepOf(preset) === stepOf(setting),
  );
}

/**
 * The shift as a number, beside its letter: "D = 3. A is 0, B is 1, and so on." The number is the letter's place in A
 * to Z, counted from 0. It labels the wheel and changes no text (U-4).
 */
export function shiftHint(startingPosition: string): string {
  const shift = startingPosition.length === 1 ? ALPHABET.indexOf(startingPosition) : -1;
  return shift < 0 ? '' : `${startingPosition} = ${shift}. A is 0, B is 1, and so on.`;
}

/** The letters A-Z that the map lacks. A map of 26 characters lacks one whenever it repeats a letter or has another character. */
export function missingLetters(map: string): string {
  return [...ALPHABET].filter((letter) => !map.includes(letter)).join('');
}

/** What is wrong with the map, in a few words for the heading of its section, or nothing. */
export function mapProblem(map: string): string {
  return missingLetters(map) ? '1 problem' : '';
}

/** The Mixed alphabet section, closed: the plain alphabet in words, or the start of the map. */
export function mapLine(map: string): SectionLine {
  if (map === ALPHABET) {
    return { text: 'A to Z, not mixed', changed: false };
  }
  const shown = map.length > MAP_LETTERS_SHOWN ? `${map.slice(0, MAP_LETTERS_SHOWN)}…` : map;
  return { text: `Map ${shown}`, changed: true };
}

/** The Moving shift section, closed: what the step does. */
export function stepLine(step: number): SectionLine {
  return step === 0
    ? { text: 'Step 0: the shift stays put', changed: false }
    : { text: `Step ${step}: the shift moves on by ${step} before every letter`, changed: true };
}
