import { letterAt, today } from '@conundrum/cipher-kit';
import { CatalogReflector, EnigmaCatalog, EnigmaModel, hasCounter, modelOf } from './enigma-catalog';
import { EnigmaState } from './enigma-keys';
import { EnigmaMachineSetting } from './enigma-setting';

/**
 * A new setting: an Enigma I with its first three rotors and reflector B, everything at A. The wirings are left out,
 * because the server takes them from the model.
 */
export function newEnigmaSetting(catalog: EnigmaCatalog, date = today()): EnigmaMachineSetting {
  const model = catalog.models.find((m) => m.id === 'EnigmaI') ?? catalog.models[0];
  const reflector = defaultReflector(model);
  return {
    type: 'Enigma',
    name: '',
    date,
    bypassCharacters: ' -',
    model: model.id,
    rotors: model.rotors
      .slice(0, model.rotorSlots)
      .map((rotor) => ({ name: rotor.name, startingPosition: 'A', ringSetting: 0 })),
    reflector: { name: reflector.name },
    plugboard: [],
  };
}

/** The reflector that a new setting of the model gets: B where it has one, or else its first. */
export function defaultReflector(model: EnigmaModel): CatalogReflector {
  return model.reflectors.find((r) => r.name === 'B') ?? model.reflectors[0];
}

/** Where the setting's wheels start. A saved position wins over the key sheet's. */
export function startState(setting: EnigmaMachineSetting, catalog: EnigmaCatalog): EnigmaState {
  const { rotors, reflector } = setting;
  const model = modelOf(setting, catalog);
  return {
    positions: rotors.map(windowLetter).join(''),
    ...(model?.reflectorSettable ? { reflectorPosition: windowLetter(reflector) } : {}),
    ...(hasCounter(model) ? { count: 0 } : {}),
  };
}

/** The letter a wheel starts at. */
export function windowLetter(wheel: { position?: number | null; startingPosition?: string }): string {
  return wheel.position == null ? wheel.startingPosition ?? 'A' : letterAt(wheel.position);
}

/** The start letters, left to right, e.g. `"QEV"`. */
export function startLetters(setting: EnigmaMachineSetting): string {
  return setting.rotors.map(windowLetter).join('');
}

/** What each rotor slot is called, left to right, for a machine with `count` wheels. */
export function slotNames(count: number): string[] {
  switch (count) {
    case 3:
      return ['Left rotor', 'Middle rotor', 'Right rotor'];
    case 4:
      return ['Greek wheel', 'Left rotor', 'Middle rotor', 'Right rotor'];
    default:
      return Array.from({ length: count }, (_, i) => `Rotor ${i + 1}`);
  }
}
