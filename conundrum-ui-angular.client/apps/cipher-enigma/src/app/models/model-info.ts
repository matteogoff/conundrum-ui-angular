import { EnigmaModel, hasRewirableReflector } from './enigma-catalog';
import { EnigmaMachineSetting } from './enigma-setting';

export interface ModelGroup {
  name: string;
  models: { id: string; name: string; note: string }[];
}

/**
 * The catalog's models under the catalog's own headings (D-11), in the order the catalog has them. The browser keeps a
 * catalog for an hour, so one from before it had the text can turn up: its models go under "Other", with no note.
 */
export function groupModels(models: readonly EnigmaModel[]): ModelGroup[] {
  const groups = new Map<string, ModelGroup>();
  for (const { id, name, group = 'Other', note = '' } of models) {
    const found = groups.get(group) ?? { name: group, models: [] };
    found.models.push({ id, name, note });
    groups.set(group, found);
  }
  return [...groups.values()];
}

/** What is special about a machine, a few words each. */
export function modelFacts(model: EnigmaModel): string[] {
  return [
    `${model.rotorSlots} of ${model.rotors.length} rotors`,
    ...(model.greekWheels.length ? ['Greek wheel'] : []),
    model.stepping === 'CogWheel' ? 'steps like an odometer' : 'double step',
    model.reflectorDriven ? 'reflector can be set, and moves' : model.reflectorSettable ? 'reflector can be set' : 'fixed reflector',
    model.hasPlugboard ? 'plugboard' : 'no plugboard',
    ...(model.uhrAllowed ? ['takes an Uhr'] : []),
    ...(model.notchOnBody ? ['rings only relabel the rotors'] : []),
    `entry wheel ${model.entryWheel.slice(0, 6)}…`,
  ];
}

/** When a wheel turns the one to its left. A custom machine's wheel brings its own notches. */
export function turnoverNote({ name, notches }: { name: string; notches?: string }, model: EnigmaModel | undefined): string {
  const wheel = model && [...model.rotors, ...model.greekWheels].find((w) => w.name === name);
  const turnovers = wheel?.turnovers ?? notches ?? '';
  if (!turnovers) {
    return 'never turns the next';
  }
  if (model?.notchOnBody) {
    return 'notch on the body';
  }
  return turnovers.length > 3 ? `${turnovers.length} turnovers` : `turnover at ${[...turnovers].join(', ')}`;
}

/** What the machine's reflector does, in a few words. */
export function reflectorNote(setting: EnigmaMachineSetting, model: EnigmaModel | undefined): string {
  if (hasRewirableReflector(setting, model)) {
    return 'wired under Uhr and UKW-D';
  }
  return model?.reflectorDriven ? 'moves while typing' : model?.reflectorSettable ? 'can be set' : 'fixed';
}
