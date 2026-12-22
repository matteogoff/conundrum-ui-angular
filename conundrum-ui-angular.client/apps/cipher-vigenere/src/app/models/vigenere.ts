import { CipherAbout, CipherDirection, today } from '@conundrum/cipher-kit';
import type { CipherSettingBase } from '@conundrum/shared-domain';

/**
 * The Vigenère setting. Mirrors the server's `VigenereSettingDto` (conundrum-ui-angular.Server/Models). Nothing outside
 * this remote reads it.
 */
export interface VigenereSetting extends CipherSettingBase {
  /** The id of a variant in the catalog, such as `"Beaufort"`. */
  variant: string;
  /** The key: the characters the variant takes, as many as the catalog allows. */
  key: string;
  /** Characters passed through unencoded, as one string (e.g. " -"). They don't use up the key. */
  bypassCharacters: string;
}

/** `GET /api/v2/ciphers/vigenere/catalog`. */
export interface VigenereCatalog {
  /** What the cipher is, for the top of the form. Missing in a catalog the browser cached before there was any. */
  readonly about?: CipherAbout;
  /** A new setting starts from the first. */
  variants: VigenereVariant[];
  maxKeyLength: number;
}

export interface VigenereVariant {
  id: string;
  name: string;
  description: string;
  /** The characters a key may have: the letters, or the digits. */
  keyCharacters: string;
  exampleKey: string;
  /** Whether encrypting and decrypting are the same, so that the direction makes no difference. */
  reciprocal: boolean;
}

/** Where the machine is. The direction is part of it because most variants aren't reciprocal. */
export interface VigenereState {
  /** The letters of the key in the order they will be used. The server works out each one; this is only carried. */
  upcomingKey: string;
  direction: CipherDirection;
}

/** The body of `POST /api/v2/ciphers/vigenere/keys`. */
export interface VigenereKeysRequest extends VigenereState {
  setting: VigenereSetting;
  input: string;
}

export interface VigenereKeysResponse {
  steps: { input: string; output: string; upcomingKey: string }[];
  upcomingKey: string;
}

/** A new setting: the catalog's first variant with its example key. */
export function newVigenereSetting({ variants: [variant] }: VigenereCatalog, date = today()): VigenereSetting {
  return { type: 'Vigenere', name: '', date, bypassCharacters: ' ', variant: variant.id, key: variant.exampleKey };
}

/** Characters one by one, with a space written as ␣. */
export function spell(characters: Iterable<string>): string {
  return [...characters].map((c) => (c === ' ' ? '␣' : c)).join(' ');
}

/** The characters of the key that the variant doesn't take, once each. */
export function refusedCharacters(key: string, variant: VigenereVariant): string[] {
  return [...new Set(key)].filter((c) => !variant.keyCharacters.includes(c));
}

/** The setting in one line. There is no catalog here, so the variant goes by its id, with a space in "VariantBeaufort". */
export function summarize({ variant, key, bypassCharacters }: VigenereSetting): string {
  const bypass = spell(bypassCharacters ?? '') || 'none';
  return `${variant.replace(/([a-z])([A-Z])/g, '$1 $2')} · Key ${key || 'none'} · Bypass ${bypass}`;
}
