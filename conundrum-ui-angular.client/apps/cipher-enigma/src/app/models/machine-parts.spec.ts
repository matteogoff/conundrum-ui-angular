import { sampleCatalog } from '../testing/enigma-samples';
import { EnigmaMachineSetting } from './enigma-setting';
import { newEnigmaSetting } from './enigma-setting.factory';
import { FIRST_UKW_D_PAIRS, withModel, withReflector, withRotor } from './machine-parts';

const [enigmaI, m4, k] = sampleCatalog.models;
const base = newEnigmaSetting(sampleCatalog);
const setting: EnigmaMachineSetting = {
  ...base,
  rotors: [
    { name: 'V', startingPosition: 'Q', ringSetting: 1, map: 'VZBRGITYUPSDNHLXAWMJQOFECK' },
    { name: 'II', startingPosition: 'E', ringSetting: 2 },
    { name: 'I', startingPosition: 'V', ringSetting: 3 },
  ],
  plugboard: ['AB', 'CD'],
  uhr: { position: 3 },
};
const names = (s: EnigmaMachineSetting) => s.rotors.map((r) => r.name);
const starts = (s: EnigmaMachineSetting) => s.rotors.map((r) => r.startingPosition).join('');

describe('withModel', () => {
  it('gives the M4 a Greek wheel and a thin reflector, and keeps the rest', () => {
    const changed = withModel(setting, m4);

    expect(names(changed)).toEqual(['Beta', 'V', 'II', 'I']);
    expect(starts(changed)).toBe('AQEV');
    expect(changed).toMatchObject({ model: 'M4', reflector: { name: 'B-thin' }, plugboard: ['AB', 'CD'], uhr: null });
  });

  it('takes the Greek wheel off again on the way back', () => {
    const back = withModel(withModel(setting, m4), enigmaI);

    expect(names(back)).toEqual(['V', 'II', 'I']);
    expect(starts(back)).toBe('QEV');
    expect(back.reflector).toEqual({ name: 'B' });
  });

  it('swaps the rotors that the model does not have, each for another one', () => {
    const changed = withModel(setting, k);

    expect(names(changed)).toEqual(['III', 'II', 'I']);
    expect(changed.rotors.map((r) => r.ringSetting)).toEqual([1, 2, 3]);
    expect(changed).toMatchObject({ reflector: { name: 'UKW', startingPosition: 'A', ringSetting: 0 }, plugboard: [], uhr: null });
  });

  it('leaves out the wirings, which belong to the old model', () => {
    expect(withModel(setting, m4).rotors.some((r) => 'map' in r)).toBe(false);
  });
});

describe('withReflector', () => {
  it('starts the UKW-D with all its pairs, and drops them with it', () => {
    const dora = withReflector(setting, enigmaI, 'D');
    expect(dora.reflector).toEqual({ name: 'D', pairs: FIRST_UKW_D_PAIRS });

    expect(withReflector(dora, enigmaI, 'C').reflector).toEqual({ name: 'C' });
  });

  it("puts the UKW-D in the place of the M4's Greek wheel", () => {
    const dora = withReflector(withModel(setting, m4), m4, 'D');
    expect(names(dora)).toEqual(['V', 'II', 'I']);

    expect(names(withReflector(dora, m4, 'C-thin'))).toEqual(['Beta', 'V', 'II', 'I']);
  });
});

describe('withRotor', () => {
  it('puts in another rotor, with the ring and start of the slot', () => {
    expect(withRotor(setting, 0, 'IV').rotors[0]).toEqual({ name: 'IV', startingPosition: 'Q', ringSetting: 1 });
  });

  it('lets two rotors change places', () => {
    const changed = withRotor(setting, 0, 'I');

    expect(names(changed)).toEqual(['I', 'II', 'V']);
    expect(starts(changed)).toBe('QEV');
  });
});

it('FIRST_UKW_D_PAIRS uses every letter but the fixed pair once', () => {
  expect([...FIRST_UKW_D_PAIRS.join('') + sampleCatalog.ukwD.fixedPair].sort().join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
});
