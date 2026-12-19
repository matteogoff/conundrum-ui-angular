import { CipherDirection, today } from '@conundrum/cipher-kit';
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
  /** Characters passed through unencoded, as one string (e.g. " -"). */
  bypassCharacters: string;
}

/** `GET /api/v2/ciphers/caesar/catalog`. */
export interface CaesarCatalog {
  presets: CaesarPreset[];
}

export interface CaesarPreset {
  name: string;
  description: string;
  map: string;
  startingPosition: string;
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

/** A new setting, from the catalog's first preset. */
export function newCaesarSetting({ presets: [preset] }: CaesarCatalog, date = today()): CaesarSetting {
  return {
    type: 'Caesar',
    name: '',
    date,
    bypassCharacters: ' ',
    map: preset.map,
    startingPosition: preset.startingPosition,
  };
}

/** The setting in one line. A space in the bypass characters is written as ␣. */
export function summarize({ map, startingPosition, bypassCharacters }: CaesarSetting): string {
  const bypass = [...(bypassCharacters ?? '')].map((c) => (c === ' ' ? '␣' : c)).join(' ') || 'none';
  return `Progressive Caesar · Map ${map} · Start ${startingPosition} · Bypass ${bypass}`;
}
