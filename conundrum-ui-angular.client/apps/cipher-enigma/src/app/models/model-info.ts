import { EnigmaModel } from './enigma-catalog';

/** What the model picker says about a model, besides what the catalog knows. A model that isn't here goes in "Other". */
const INFO: Record<string, { group: string; note: string }> = {
  EnigmaI: { group: 'Army and Air Force', note: '1932–45. The Air Force added the UKW-D and the Uhr in 1944.' },
  M3: { group: 'Navy', note: 'From 1934. Rotors VI to VIII have two notches.' },
  M4: { group: 'Navy', note: 'U-boats, from 1942. A Greek wheel beside a thin reflector.' },
  T: { group: 'Navy', note: '“Tirpitz”, 1942, for the Japanese navy. Rotors with five notches.' },
  D: { group: 'Commercial', note: '1926. The first with a reflector that can be set.' },
  K: { group: 'Commercial', note: '1927. As the D, with the notch on the letter ring.' },
  SwissK: { group: 'Commercial', note: 'The K as rewired for the Swiss Air Force, from 1939.' },
  Railway: { group: 'Commercial', note: 'The K as rewired for the German railway, 1940–41.' },
  RailwayBP: { group: 'Commercial', note: 'The same machine as Bletchley Park reconstructed it.' },
  G31: { group: 'Counter machines', note: 'Moves like an odometer, and counts the keys.' },
  G312: { group: 'Counter machines', note: 'The Abwehr’s machine now at Bletchley Park.' },
  G260: { group: 'Counter machines', note: 'The Abwehr’s machine found in Argentina.' },
};

export interface ModelGroup {
  name: string;
  models: { id: string; name: string; note: string }[];
}

/** The catalog's models by group, in the order the catalog has them. */
export function groupModels(models: readonly EnigmaModel[]): ModelGroup[] {
  const groups = new Map<string, ModelGroup>();
  for (const { id, name } of models) {
    const { group, note } = INFO[id] ?? { group: 'Other', note: '' };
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
