import { CatalogReflector, EnigmaModel, hasRewirableReflector } from './enigma-catalog';
import { EnigmaMachineSetting, ReflectorSetting, RotorSetting } from './enigma-setting';
import { windowLetter } from './enigma-setting.factory';

/*
 * Changing which parts a machine is built from. Every function gives a setting that fits its model, and leaves out the
 * wirings: the server takes those from the model, and refuses one left over from another wheel.
 */

/** A real UKW-D key, of 11 March 1945: the UKW-D only works with all its pairs, so it starts with one that does. */
export const FIRST_UKW_D_PAIRS = ['AV', 'BO', 'CT', 'DM', 'EZ', 'FN', 'GX', 'HQ', 'IS', 'KR', 'LU', 'PW'];

/** Moves the setting to another model, keeping all that the new one has too. */
export function withModel(setting: EnigmaMachineSetting, model: EnigmaModel): EnigmaMachineSetting {
  const { name } = setting.reflector;
  // The M4's B-thin does the job of the others' B.
  const reflector = [name, `${name}-thin`, name.replace('-thin', ''), 'B', 'B-thin']
    .map((candidate) => model.reflectors.find((r) => r.name === candidate))
    .find((r) => r) ?? model.reflectors[0];
  return withReflector(
    {
      ...setting,
      model: model.id,
      plugboard: model.hasPlugboard ? setting.plugboard.slice(0, model.maxPlugPairs) : [],
      uhr: model.uhrAllowed ? setting.uhr : null,
    },
    model,
    reflector.name,
  );
}

/** Puts in another reflector. On the M4 this can add or remove the Greek wheel: the UKW-D takes up its place. */
export function withReflector(setting: EnigmaMachineSetting, model: EnigmaModel, name: string): EnigmaMachineSetting {
  const part = model.reflectors.find((r) => r.name === name) ?? model.reflectors[0];
  const changed = { ...setting, reflector: reflectorSetting(setting.reflector, model, part) };
  return { ...changed, rotors: fitRotors(changed, model) };
}

/** Puts a rotor in a slot. If it's already in another one, the two change places; rings and starts stay put. */
export function withRotor(setting: EnigmaMachineSetting, slot: number, name: string): EnigmaMachineSetting {
  const from = setting.rotors.findIndex((r) => r.name === name);
  const previous = setting.rotors[slot].name;
  return {
    ...setting,
    rotors: setting.rotors.map((rotor, i) => (i === slot ? wheel(name, rotor) : i === from ? wheel(previous, rotor) : rotor)),
  };
}

/** Whether the first wheel is a Greek wheel. */
export function hasGreekWheel(setting: EnigmaMachineSetting, model: EnigmaModel | undefined): boolean {
  return !!model?.greekWheels.length && !hasRewirableReflector(setting, model);
}

function reflectorSetting(old: ReflectorSetting, model: EnigmaModel, { name, rewirable }: CatalogReflector): ReflectorSetting {
  return {
    name,
    ...(model.reflectorSettable ? { startingPosition: windowLetter(old), ringSetting: old.ringSetting ?? 0 } : {}),
    ...(rewirable ? { pairs: old.pairs?.length ? old.pairs : FIRST_UKW_D_PAIRS } : {}),
  };
}

function fitRotors(setting: EnigmaMachineSetting, model: EnigmaModel): RotorSetting[] {
  const rotors = setting.rotors.slice(-model.rotorSlots);
  while (rotors.length < model.rotorSlots) {
    rotors.unshift({ name: '', startingPosition: 'A', ringSetting: 0 });
  }

  // A rotor stays if the model has it. The other slots get the first ones left in the box.
  const box = model.rotors.map((r) => r.name);
  const kept = rotors.map(({ name }, i) => box.includes(name) && rotors.findIndex((r) => r.name === name) === i);
  const free = box.filter((name) => !rotors.some((r, i) => kept[i] && r.name === name));
  const fitted = rotors.map((rotor, i) => wheel(kept[i] ? rotor.name : (free.shift() ?? box[0]), rotor));

  if (!hasGreekWheel(setting, model)) {
    return fitted;
  }
  const old = setting.rotors.length > model.rotorSlots ? setting.rotors[0] : undefined;
  const greek = model.greekWheels.find((w) => w.name === old?.name) ?? model.greekWheels[0];
  return [wheel(greek.name, old), ...fitted];
}

/** A wheel in a slot, with the ring and start of the one before it. */
function wheel(name: string, before?: RotorSetting): RotorSetting {
  return { name, startingPosition: before ? windowLetter(before) : 'A', ringSetting: before?.ringSetting ?? 0 };
}
