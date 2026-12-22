import { CipherAbout, CipherDirection, today } from '@conundrum/cipher-kit';
import type { CipherSettingBase } from '@conundrum/shared-domain';

/**
 * The Caesar setting. Mirrors the server's `CaesarSettingDto` (conundrum-ui-angular.Server/Models). Nothing outside
 * this remote reads it.
 */
export interface CaesarSetting extends CipherSettingBase {
  /** The substitution alphabet: each letter A-Z once. */
  map: string;
  /** How far the alphabet is shifted before the first key moves it on. `"A"` is no shift. */
  startingPosition: string;
  /**
   * How many letters the alphabet moves on before each key, 0-25. Messages saved before there was a step have none:
   * read it with {@link stepOf}.
   */
  step?: number;
  /** Characters passed through unencoded, as one string (e.g. " -"). */
  bypassCharacters: string;
}

/** `GET /api/v2/ciphers/caesar/catalog`. */
export interface CaesarCatalog {
  /** What the cipher is, for the top of the form. Missing in a catalog the browser cached before there was any. */
  readonly about?: CipherAbout;
  /** Ready-made ciphers. A new setting starts from the first. */
  presets: CaesarPreset[];
  /** The alphabets of the affine ciphers, `ax + b`. Missing in a catalog the browser cached before there were any. */
  multipliers?: CaesarMultiplier[];
}

export interface CaesarPreset {
  name: string;
  description: string;
  map: string;
  startingPosition: string;
  /** Missing in a catalog the browser cached before there was a step. */
  step?: number;
}

/** The map for `ax`, with a step of 0. The shift comes before the map, so the start numbered `s` adds `as`. */
export interface CaesarMultiplier {
  multiplier: number;
  map: string;
}

/** Where the machine is. The direction is part of it because the cipher isn't reciprocal. */
export interface CaesarState {
  position: string;
  direction: CipherDirection;
}

/** The body of `POST /api/v2/ciphers/caesar/keys`. */
export interface CaesarKeysRequest extends CaesarState {
  setting: CaesarSetting;
  input: string;
}

export interface CaesarKeysResponse {
  steps: { input: string; output: string; position: string }[];
  position: string;
}

/**
 * The step, which is 1 where there is none: every Caesar moved on by one before settings had a step. The same as Core's
 * `CaesarMachineSetting.DefaultStep`.
 */
export function stepOf({ step }: Pick<CaesarSetting, 'step'>): number {
  return step ?? 1;
}

/** A new setting, from the catalog's first preset. */
export function newCaesarSetting({ presets: [preset] }: CaesarCatalog, date = today()): CaesarSetting {
  return {
    type: 'Caesar',
    name: '',
    date,
    bypassCharacters: ' ',
    map: preset.map,
    startingPosition: preset.startingPosition,
    step: stepOf(preset),
  };
}

/** The setting in one line. A space in the bypass characters is written as ␣. */
export function summarize(setting: CaesarSetting): string {
  const { map, startingPosition, bypassCharacters } = setting;
  const bypass = [...(bypassCharacters ?? '')].map((c) => (c === ' ' ? '␣' : c)).join(' ') || 'none';
  return `Map ${map} · Start ${startingPosition} · Step ${stepOf(setting)} · Bypass ${bypass}`;
}
