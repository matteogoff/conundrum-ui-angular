/**
 * Enigma machine configuration models, shared across the host and remotes.
 *
 * These mirror the server's `EnigmaSettingDto` (conundrum-ui-angular.Server/Models),
 * which maps to `EnigmaMachineSetting` in Conundrum.Core. JSON is camelCase.
 */

export interface RotorSetting {
  name: string;
  /** A single letter A-Z (a `char` in C#). */
  startingPosition: string;
  /** Saved 0-based position; omit/null to start at `startingPosition`. */
  position?: number | null;
  /** Ring setting (Ringstellung), 0-25: 0 is ring A. */
  ringSetting: number;
  /** 26-character substitution wiring, e.g. "EKMFLGDQVZNTOWYHXUSPAIBRCJ". May be empty for a catalog model. */
  map: string;
  /** Turnover letters, e.g. "Q". May be empty for a catalog model. */
  notches: string;
}

export interface ReflectorSetting {
  /** 26-character wiring that pairs letters (A→Y implies Y→A). May be empty for a catalog model. */
  map: string;
  /** e.g. "B", "C-thin", or "D" for the rewirable UKW-D. */
  name: string;
  /** Settable reflectors only: the start letter. */
  startingPosition?: string;
  /** Settable reflectors only: the saved 0-based position. */
  position?: number | null;
  /** Settable reflectors only: the ring setting, 0-25. */
  ringSetting?: number;
  /** UKW-D only: the twelve plug pairs in German (key sheet) notation; J-Y is implied. */
  pairs?: string[];
}

/** The Enigma-Uhr attached to the plugboard. */
export interface UhrSetting {
  /** Dial position 0-39; 0 behaves like ordinary cables. */
  position: number;
}

/** Plugboard pairs, e.g. `["AB", "CD"]` swaps A↔B and C↔D. */
export type PlugBoardSetting = string[];

export interface CipherSettingBase {
  /** Mongo ObjectId hex string (absent until persisted). */
  id?: string;
  /** ISO date (yyyy-MM-dd). */
  date: string;
  /** Cipher discriminator; the API supports "Enigma" and "Caesar". */
  type: string;
  name: string;
  /** Characters passed through unencoded, as one string (e.g. " -"). */
  bypassCharacters: string;
  summary?: string;
}

export interface EnigmaMachineSetting extends CipherSettingBase {
  /**
   * Model id from `GET /api/v2/ciphers/enigma/catalog` (e.g. "EnigmaI", "M4") or "Custom".
   * The API always returns it. When it is omitted on save, the rotors are read
   * in the legacy right-to-left order and stored as "Custom".
   */
  model?: string;
  /** Left to right (slow to fast); on the M4 the Greek wheel comes first. */
  rotors: RotorSetting[];
  reflector: ReflectorSetting;
  /** With an Uhr attached, the order of the pairs is the cabling order. */
  plugboard: PlugBoardSetting;
  uhr?: UhrSetting | null;
  /**
   * Edit count, starting at 1. Send back the one you loaded: saving a stale
   * revision answers 409. Omit to overwrite whatever is stored.
   */
  revision?: number;
}
