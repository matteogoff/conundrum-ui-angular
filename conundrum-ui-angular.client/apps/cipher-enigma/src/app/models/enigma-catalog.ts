import { EnigmaMachineSetting } from './enigma-setting';

/** `GET /api/v2/ciphers/enigma/catalog`. Mirrors the server's `EnigmaCatalogDto`, as far as this plug-in reads it. */
export interface EnigmaCatalog {
  models: EnigmaModel[];
}

export interface EnigmaModel {
  /** The value for a setting's `model`. */
  id: string;
  name: string;
  /** Not counting the M4's Greek wheel. */
  rotorSlots: number;
  rotors: CatalogWheel[];
  greekWheels: CatalogWheel[];
  reflectors: { name: string; wiring: string; rewirable: boolean }[];
  /** Whether the reflector has a ring and a start position. */
  reflectorSettable: boolean;
  hasPlugboard: boolean;
  maxPlugPairs: number;
}

export interface CatalogWheel {
  name: string;
  wiring: string;
  /** The window letters at which the next key steps the wheel to the left. */
  turnovers: string;
}

/** The setting's model, or `undefined` for a custom machine, which the catalog doesn't list. */
export function modelOf(setting: EnigmaMachineSetting, catalog: EnigmaCatalog): EnigmaModel | undefined {
  return catalog.models.find((model) => model.id === setting.model);
}
