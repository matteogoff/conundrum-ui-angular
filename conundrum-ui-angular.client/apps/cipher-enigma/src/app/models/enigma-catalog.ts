import type { CipherAbout } from '@conundrum/cipher-kit';
import { EnigmaMachineSetting } from './enigma-setting';

/** `GET /api/v2/ciphers/enigma/catalog`. Mirrors the server's `EnigmaCatalogDto`. */
export interface EnigmaCatalog {
  /** What the form says about the machine, above everything else. A catalog cached before it had the text has none. */
  readonly about?: CipherAbout;
  models: EnigmaModel[];
  uhr: UhrReference;
  ukwD: UkwDReference;
}

export interface EnigmaModel {
  /** The value for a setting's `model`. */
  id: string;
  name: string;
  /** The heading it is listed under, such as "Navy". A catalog cached before it had the text has none. */
  readonly group?: string;
  /** A sentence about it: when it was used and what sets it apart. */
  readonly note?: string;
  /** The wiring of the entry wheel, from A. */
  entryWheel: string;
  /** `Lever` has the double step; `CogWheel` counts like an odometer. */
  stepping: 'Lever' | 'CogWheel';
  /** Not counting the M4's Greek wheel. */
  rotorSlots: number;
  rotors: CatalogWheel[];
  greekWheels: CatalogWheel[];
  reflectors: CatalogReflector[];
  /** Whether the reflector has a ring and a start position. */
  reflectorSettable: boolean;
  /** Whether the reflector moves while typing. */
  reflectorDriven: boolean;
  /** Whether the notch is on the rotor's body, so that the ring doesn't move it. */
  notchOnBody: boolean;
  hasPlugboard: boolean;
  maxPlugPairs: number;
  uhrAllowed: boolean;
}

export interface CatalogWheel {
  name: string;
  wiring: string;
  /** The window letters at which the next key steps the wheel to the left. */
  turnovers: string;
}

export interface CatalogReflector {
  name: string;
  wiring: string;
  /** Wired from the key sheet: the UKW-D. */
  rewirable: boolean;
}

export interface UhrReference {
  /** How many positions the dial has, from 0. */
  positions: number;
  /** The number of cables it takes: no more and no fewer. */
  cables: number;
  /** For each tens digit, the letters that can stand for it in the position's code. */
  tensCode: string[];
  unitsCode: string[];
}

export interface UkwDReference {
  /** The number of pairs on a key sheet. */
  pairCount: number;
  /** The pair that is always connected, so it has no sockets. */
  fixedPair: string;
}

/** The setting's model, or `undefined` for a custom machine, which the catalog doesn't list. */
export function modelOf(setting: EnigmaMachineSetting, catalog: EnigmaCatalog): EnigmaModel | undefined {
  return catalog.models.find((model) => model.id === setting.model);
}

/** Whether the machine has the rewirable reflector in it. */
export function hasRewirableReflector(setting: EnigmaMachineSetting, model: EnigmaModel | undefined): boolean {
  return !!model?.reflectors.find((r) => r.name === setting.reflector.name)?.rewirable;
}

/** Whether the machine counts its keys: the Zählwerk models, which are the ones driven by cog wheels. */
export function hasCounter(model: EnigmaModel | undefined): boolean {
  return model?.stepping === 'CogWheel';
}
