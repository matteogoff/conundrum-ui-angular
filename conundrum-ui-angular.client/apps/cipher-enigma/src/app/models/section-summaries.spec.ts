import { sampleCatalog } from '../testing/enigma-samples';
import { EnigmaMachineSetting } from './enigma-setting';
import { newEnigmaSetting } from './enigma-setting.factory';
import { FIRST_UKW_D_PAIRS, withModel, withReflector } from './machine-parts';
import { boardSummary, extrasSummary, modelsSummary, ringsSummary, uhrMiscabled, ukwDIncomplete } from './section-summaries';

const [enigmaI, m4, k] = sampleCatalog.models;
const setting = newEnigmaSetting(sampleCatalog);
const tenCables = ['AB', 'CD', 'EF', 'GH', 'IJ', 'KL', 'MN', 'OP', 'QR', 'ST'];

describe('modelsSummary', () => {
  it('counts the models and their groups', () => {
    expect(modelsSummary(sampleCatalog.models)).toBe('3 models in 3 groups');
    expect(modelsSummary([enigmaI, m4, { ...k, group: 'Navy' }])).toBe('3 models in 2 groups');
    expect(modelsSummary([k])).toBe('1 model in 1 group');
  });
});

describe('boardSummary', () => {
  it('invites a click on an empty board', () => {
    expect(boardSummary([])).toEqual({ text: '26 sockets to click', changed: false });
  });

  it('counts the cables that are plugged in', () => {
    expect(boardSummary(['AB'])).toEqual({ text: '1 cable plugged', changed: true });
    expect(boardSummary(['AB', 'CD', 'EF'])).toEqual({ text: '3 cables plugged', changed: true });
  });

  it('leaves out half a pair, which has no cable yet', () => {
    expect(boardSummary(['AB', 'C'])).toEqual({ text: '1 cable plugged', changed: true });
    expect(boardSummary(['C'])).toEqual({ text: '26 sockets to click', changed: false });
  });
});

describe('ringsSummary', () => {
  const withRings = (rings: number[], from = setting): EnigmaMachineSetting => ({
    ...from,
    rotors: from.rotors.map((rotor, i) => ({ ...rotor, ringSetting: rings[i] })),
  });

  it('reads a new setting as the default', () => {
    expect(ringsSummary(setting, enigmaI)).toEqual({ text: 'Rings 01 01 01 · Reflector B', changed: false });
  });

  it('names a ring that was moved', () => {
    expect(ringsSummary(withRings([0, 5, 25]), enigmaI)).toEqual({ text: 'Rings 01 06 26 · Reflector B', changed: true });
  });

  it('names another reflector than the one a new setting gets', () => {
    expect(ringsSummary(withReflector(setting, enigmaI, 'C'), enigmaI)).toEqual({ text: 'Rings 01 01 01 · Reflector C', changed: true });
  });

  it("takes the model's first reflector as its default where it has no B", () => {
    const fourWheels = withModel(setting, m4);

    expect(ringsSummary(fourWheels, m4)).toEqual({ text: 'Rings 01 01 01 01 · Reflector B-thin', changed: false });
    expect(ringsSummary(withReflector(fourWheels, m4, 'C-thin'), m4).changed).toBe(true);
  });

  it('adds the ring and start of a reflector that can be set', () => {
    const settable = withModel(setting, k);
    expect(ringsSummary(settable, k)).toEqual({ text: 'Rings 01 01 01 · Reflector UKW, ring 01, start A', changed: false });

    const turned = { ...settable, reflector: { ...settable.reflector, startingPosition: 'M', ringSetting: 2 } };
    expect(ringsSummary(turned, k)).toEqual({ text: 'Rings 01 01 01 · Reflector UKW, ring 03, start M', changed: true });
  });

  it("can't tell which reflector a custom machine started with", () => {
    const custom = { ...setting, model: 'Custom' };

    expect(ringsSummary(custom, undefined)).toEqual({ text: 'Rings 01 01 01 · Reflector B', changed: false });
    expect(ringsSummary(withRings([1, 0, 0], custom), undefined).changed).toBe(true);
  });
});

describe('extrasSummary', () => {
  const extras = (s: EnigmaMachineSetting, model = enigmaI) => extrasSummary(s, model, sampleCatalog);

  it('is off with neither in use', () => {
    expect(extras(setting)).toEqual({ text: 'Off', changed: false, problem: '' });
  });

  it('gives the position of the Uhr', () => {
    expect(extras({ ...setting, plugboard: tenCables, uhr: { position: 12 } })).toEqual({ text: 'Uhr at 12', changed: true, problem: '' });
  });

  it('says that the UKW-D is wired', () => {
    expect(extras(withReflector(setting, enigmaI, 'D'))).toEqual({ text: 'UKW-D wired', changed: true, problem: '' });
  });

  it('names both when both are in use', () => {
    const both = { ...withReflector(setting, enigmaI, 'D'), plugboard: tenCables, uhr: { position: 0 } };

    expect(extras(both).text).toBe('Uhr at 0 · UKW-D wired');
  });

  it('counts what is wrong: an Uhr with too few cables, a UKW-D with too few pairs', () => {
    const dora = withReflector(setting, enigmaI, 'D');
    const unwired = { ...dora, reflector: { ...dora.reflector, pairs: ['AB', 'CD'] } };

    expect(extras({ ...setting, uhr: { position: 0 } }).problem).toBe('1 problem');
    expect(extras(unwired).problem).toBe('1 problem');
    expect(extras({ ...unwired, plugboard: ['AB'], uhr: { position: 3 } }).problem).toBe('2 problems');
  });
});

describe('uhrMiscabled', () => {
  it('wants exactly ten cables, once an Uhr is attached', () => {
    expect(uhrMiscabled(null, 3, sampleCatalog.uhr)).toBe(false);
    expect(uhrMiscabled({ position: 0 }, 9, sampleCatalog.uhr)).toBe(true);
    expect(uhrMiscabled({ position: 0 }, 10, sampleCatalog.uhr)).toBe(false);
    expect(uhrMiscabled({ position: 0 }, 11, sampleCatalog.uhr)).toBe(true);
  });
});

describe('ukwDIncomplete', () => {
  const { ukwD } = sampleCatalog;

  it('is complete with all twelve pairs', () => {
    expect(ukwDIncomplete(FIRST_UKW_D_PAIRS, ukwD)).toBe(false);
  });

  it('is incomplete with a pair missing, half typed, or one too many', () => {
    expect(ukwDIncomplete(FIRST_UKW_D_PAIRS.slice(1), ukwD)).toBe(true);
    expect(ukwDIncomplete([...FIRST_UKW_D_PAIRS.slice(1), 'A'], ukwD)).toBe(true);
    expect(ukwDIncomplete([...FIRST_UKW_D_PAIRS, 'JY'], ukwD)).toBe(true);
  });

  it('does not count a pair on the letters that have no sockets', () => {
    expect(ukwDIncomplete([...FIRST_UKW_D_PAIRS.slice(1), 'JY'], ukwD)).toBe(true);
  });
});
