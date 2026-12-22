import { sampleCatalog } from '../testing/enigma-samples';
import { EnigmaMachineSetting } from './enigma-setting';
import { defaultReflector, newEnigmaSetting, slotNames, startState } from './enigma-setting.factory';

describe('newEnigmaSetting', () => {
  it('is an unnamed Enigma I with rotors I-II-III and reflector B', () => {
    const setting = newEnigmaSetting(sampleCatalog, '2026-12-18');

    expect(setting).toMatchObject({ type: 'Enigma', model: 'EnigmaI', name: '', date: '2026-12-18', plugboard: [] });
    expect(setting.rotors.map((r) => `${r.name}:${r.startingPosition}`)).toEqual(['I:A', 'II:A', 'III:A']);
    expect(setting.reflector).toEqual({ name: 'B' });
  });
});

describe('startState', () => {
  const setting = newEnigmaSetting(sampleCatalog);

  it('starts at the key sheet, unless a position was saved', () => {
    const rotors = [
      { ...setting.rotors[0], startingPosition: 'Q' },
      { ...setting.rotors[1], startingPosition: 'E', position: 0 },
      { ...setting.rotors[2], startingPosition: 'V', position: 25 },
    ];

    expect(startState({ ...setting, rotors }, sampleCatalog)).toEqual({ positions: 'QAZ' });
  });

  it('has a reflector position only on a model whose reflector can be set', () => {
    const settable: EnigmaMachineSetting = { ...setting, model: 'K', reflector: { name: 'K', startingPosition: 'M' } };
    const custom: EnigmaMachineSetting = { ...settable, model: 'Custom' };

    expect(startState(settable, sampleCatalog)).toEqual({ positions: 'AAA', reflectorPosition: 'M' });
    expect(startState(custom, sampleCatalog)).toEqual({ positions: 'AAA' });
  });
});

describe('defaultReflector', () => {
  it("is B, or the model's first where it has no B", () => {
    const [enigmaI, m4, k] = sampleCatalog.models;

    expect(defaultReflector(enigmaI).name).toBe('B');
    expect(defaultReflector(m4).name).toBe('B-thin');
    expect(defaultReflector(k).name).toBe('UKW');
  });
});

describe('slotNames', () => {
  it('names the slots left to right', () => {
    expect(slotNames(1)).toEqual(['Rotor 1']);
    expect(slotNames(3)).toEqual(['Left rotor', 'Middle rotor', 'Right rotor']);
    expect(slotNames(4)[0]).toBe('Greek wheel');
  });
});
