import { EnigmaMachineSetting } from '@conundrum/shared-domain';
import { applyEnigmaSettingForm, buildEnigmaSetting, toEnigmaSettingForm } from './enigma-setting.factory';

describe('buildEnigmaSetting', () => {
  const today = new Date('2026-09-27T12:00:00Z');

  it('builds a three-rotor Enigma I setting', () => {
    const setting = buildEnigmaSetting({ name: ' Daily ', summary: '', startingPositions: 'abc', plugboard: '' }, today);

    expect(setting.name).toBe('Daily');
    expect(setting.summary).toBeUndefined();
    expect(setting.date).toBe('2026-09-27');
    expect(setting.type).toBe('Enigma');
    expect(setting.rotors.map((r) => `${r.name}:${r.startingPosition}`)).toEqual(['I:A', 'II:B', 'III:C']);
    expect(setting.reflector.name).toBe('B');
    expect(setting.plugboard).toEqual([]);
  });

  it('defaults missing starting positions to A and ignores non-letters', () => {
    const setting = buildEnigmaSetting({ name: 'x', summary: '', startingPositions: 'Q-', plugboard: '' }, today);

    expect(setting.rotors.map((r) => r.startingPosition)).toEqual(['Q', 'A', 'A']);
  });

  it('splits plugboard pairs on spaces and commas', () => {
    const setting = buildEnigmaSetting({ name: 'x', summary: '', startingPositions: '', plugboard: 'ab, cd  ef' }, today);

    expect(setting.plugboard).toEqual(['AB', 'CD', 'EF']);
  });
});

describe('editing a stored setting', () => {
  const oneRotor: EnigmaMachineSetting & { id: string } = {
    id: 'abc',
    date: '2026-12-01',
    type: 'Enigma',
    name: 'One rotor preset',
    summary: 'Rotor I, reflector B, plug A-K',
    bypassCharacters: ' -',
    rotors: [{ name: 'I', startingPosition: 'C', ringSetting: 0, map: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notches: 'F' }],
    reflector: { name: 'Reflector', map: 'YRUHQSLDPXNGOKMIEBFZCWVJAT' },
    plugboard: ['AK', 'BZ'],
  };

  it('fills the form from the setting', () => {
    expect(toEnigmaSettingForm(oneRotor)).toEqual({
      name: 'One rotor preset',
      summary: 'Rotor I, reflector B, plug A-K',
      startingPositions: 'C',
      plugboard: 'AK BZ',
    });
  });

  it('changes only the form fields, keeping the rotors, reflector and id', () => {
    const edited = applyEnigmaSettingForm(oneRotor, { name: ' Mine ', summary: '', startingPositions: 'qx', plugboard: 'cd' });

    expect(edited.id).toBe('abc');
    expect(edited.name).toBe('Mine');
    expect(edited.summary).toBeUndefined();
    expect(edited.rotors).toEqual([{ ...oneRotor.rotors[0], startingPosition: 'Q' }]);
    expect(edited.reflector).toEqual(oneRotor.reflector);
    expect(edited.plugboard).toEqual(['CD']);
    expect(oneRotor.name).toBe('One rotor preset');
  });
});
