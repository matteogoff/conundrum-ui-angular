import { sampleCatalog } from '../testing/enigma-samples';
import { EnigmaModel } from './enigma-catalog';
import { newEnigmaSetting } from './enigma-setting.factory';
import { withModel, withReflector } from './machine-parts';
import { groupModels, modelFacts, reflectorNote, turnoverNote } from './model-info';

const [enigmaI, m4, k] = sampleCatalog.models;
const setting = newEnigmaSetting(sampleCatalog);

/** A model as a catalog had it before the group and the note were added. */
function beforeTheText({ group, note, ...model }: EnigmaModel): EnigmaModel {
  void group;
  void note;
  return model;
}

describe('model info', () => {
  it("groups the models under the catalog's headings, in the catalog's order", () => {
    const groups = groupModels([enigmaI, m4, k, { ...k, id: 'M3', name: 'Enigma M3', group: 'Navy' }, { ...k, id: 'New', name: 'Enigma New', group: 'Museum pieces' }]);

    expect(groups.map((g) => [g.name, g.models.map((m) => m.name)])).toEqual([
      ['Army and Air Force', ['Enigma I']],
      ['Navy', ['Enigma M4', 'Enigma M3']],
      ['Commercial', ['Enigma K']],
      ['Museum pieces', ['Enigma New']],
    ]);
  });

  it("keeps each model's note from the catalog", () => {
    const [group] = groupModels([{ ...k, note: 'Never left the workshop.' }]);

    expect(group.models).toEqual([{ id: 'K', name: 'Enigma K', note: 'Never left the workshop.' }]);
  });

  it('puts the models of a catalog cached before it had the text under "Other", with no note', () => {
    const groups = groupModels([enigmaI, beforeTheText(m4), beforeTheText(k)]);

    expect(groups).toEqual([
      { name: 'Army and Air Force', models: [{ id: 'EnigmaI', name: 'Enigma I', note: enigmaI.note }] },
      {
        name: 'Other',
        models: [
          { id: 'M4', name: 'Enigma M4', note: '' },
          { id: 'K', name: 'Enigma K', note: '' },
        ],
      },
    ]);
  });

  it('says what is special about a model', () => {
    expect(modelFacts(m4)).toEqual(expect.arrayContaining(['3 of 8 rotors', 'Greek wheel', 'fixed reflector', 'plugboard']));
    expect(modelFacts(k)).toEqual(expect.arrayContaining(['reflector can be set', 'no plugboard', 'entry wheel QWERTZ…']));
  });
});

describe('turnoverNote', () => {
  it("reads a model's wheel from the catalog", () => {
    expect(turnoverNote({ name: 'I' }, enigmaI)).toBe('turnover at Q');
    expect(turnoverNote({ name: 'VI' }, m4)).toBe('turnover at Z, M');
    expect(turnoverNote({ name: 'Beta' }, m4)).toBe('never turns the next');
  });

  it('counts the turnovers of a wheel with many, and says when the ring does not move them', () => {
    expect(turnoverNote({ name: 'I' }, { ...enigmaI, rotors: [{ ...enigmaI.rotors[0], turnovers: 'ACEGI' }] })).toBe('5 turnovers');
    expect(turnoverNote({ name: 'I' }, { ...enigmaI, notchOnBody: true })).toBe('notch on the body');
  });

  it("reads a custom machine's wheel from the setting", () => {
    expect(turnoverNote({ name: 'Mine', notches: 'F' }, undefined)).toBe('turnover at F');
    expect(turnoverNote({ name: 'Mine' }, undefined)).toBe('never turns the next');
  });
});

describe('reflectorNote', () => {
  it('says whether the reflector is fixed, can be set, moves, or is wired by hand', () => {
    const settable = withModel(setting, k);

    expect(reflectorNote(setting, enigmaI)).toBe('fixed');
    expect(reflectorNote(settable, k)).toBe('can be set');
    expect(reflectorNote(settable, { ...k, reflectorDriven: true })).toBe('moves while typing');
    expect(reflectorNote(withReflector(setting, enigmaI, 'D'), enigmaI)).toBe('wired under Uhr and UKW-D');
    expect(reflectorNote(setting, undefined)).toBe('fixed');
  });
});
