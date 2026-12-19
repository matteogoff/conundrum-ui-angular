import { sampleCatalog } from '../testing/enigma-samples';
import { groupModels, modelFacts } from './model-info';

const [enigmaI, m4, k] = sampleCatalog.models;

describe('model info', () => {
  it('groups the models, and puts one it does not know under "Other"', () => {
    const groups = groupModels([enigmaI, m4, k, { ...k, id: 'New', name: 'Enigma New' }]);

    expect(groups.map((g) => [g.name, g.models.map((m) => m.name)])).toEqual([
      ['Army and Air Force', ['Enigma I']],
      ['Navy', ['Enigma M4']],
      ['Commercial', ['Enigma K']],
      ['Other', ['Enigma New']],
    ]);
  });

  it('says what is special about a model', () => {
    expect(modelFacts(m4)).toEqual(expect.arrayContaining(['3 of 8 rotors', 'Greek wheel', 'fixed reflector', 'plugboard']));
    expect(modelFacts(k)).toEqual(expect.arrayContaining(['reflector can be set', 'no plugboard', 'entry wheel QWERTZ…']));
  });
});
