/**
 * Enigma machine configuration models, shared across the host and remotes.
 *
 * These mirror the server's `CipherSettingDto` (conundrum-ui-angular.Server/Models),
 * which maps to `EnigmaMachineSetting` in Conundrum.Core. JSON is camelCase.
 */

export interface RotorSetting {
  name: string;
  /** A single letter A-Z (a `char` in C#). */
  startingPosition: string;
  /** Saved 0-based position; omit/null to start at `startingPosition`. */
  position?: number | null;
  /** 0-25; accepted and stored but not yet applied by the engine. */
  ringSetting: number;
  /** 26-character substitution wiring, e.g. "EKMFLGDQVZNTOWYHXUSPAIBRCJ". */
  map: string;
  /** Turnover/notch letters, e.g. "Q". */
  notches: string;
}

export interface ReflectorSetting {
  /** 26-character wiring that pairs letters (A→Y implies Y→A). */
  map: string;
  name: string;
}

/** Plugboard pairs, e.g. `["AB", "CD"]` swaps A↔B and C↔D. */
export type PlugBoardSetting = string[];

export interface CipherSettingBase {
  /** Mongo ObjectId hex string (absent until persisted). */
  id?: string;
  /** ISO date (yyyy-MM-dd). */
  date: string;
  /** Cipher discriminator; the API currently supports "Enigma". */
  type: string;
  name: string;
  /** Characters passed through unencoded, as one string (e.g. " -"). */
  bypassCharacters: string;
  summary?: string;
}

export interface EnigmaMachineSetting extends CipherSettingBase {
  rotors: RotorSetting[];
  reflector: ReflectorSetting;
  plugboard: PlugBoardSetting;
}
