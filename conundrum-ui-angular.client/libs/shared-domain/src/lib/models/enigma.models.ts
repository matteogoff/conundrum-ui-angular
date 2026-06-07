/**
 * Enigma machine configuration models, shared across the host and remotes.
 *
 * These mirror the .NET `EnigmaMachineSetting` hierarchy in Conundrum.Core
 * (Conundrum.Model). Over the wire a C# `Dictionary<char, char>` serialises to
 * a JSON object with single-character string keys/values, so `PlugBoardSetting`
 * is modelled as `Record<string, string>` here.
 */

export interface RotorSetting {
  name: string;
  /** Char in C#; a single-character string in TS. */
  startingPosition: string;
  position: number;
  ringSetting: number;
  /** 26-character substitution wiring, e.g. "EKMFLGDQVZNTOWYHXUSPAIBRCJ". */
  map: string;
  /** Turnover/notch positions, e.g. "Q". */
  notches: string;
}

export interface ReflectorSetting {
  /** 26-character symmetric mapping. */
  map: string;
  name: string;
}

/** Bidirectional plugboard swaps. C# `Dictionary<char,char>` -> JSON object. */
export type PlugBoardSetting = Record<string, string>;

export interface CipherSettingBase {
  /** Mongo ObjectId hex string (absent until persisted). */
  id?: string;
  /** ISO date string. */
  date: string;
  /** Cipher discriminator, e.g. "Enigma" | "Caesar". */
  type: string;
  name: string;
  bypassCharacters: string;
  summary?: string;
}

export interface EnigmaMachineSetting extends CipherSettingBase {
  rotors: RotorSetting[];
  reflector: ReflectorSetting;
  plugboard: PlugBoardSetting;
}

/** Preset identifiers exposed by the API's EnigmaMachineFactory. */
export type EnigmaPreset = 'OneRotor' | 'ThreeRotor';
