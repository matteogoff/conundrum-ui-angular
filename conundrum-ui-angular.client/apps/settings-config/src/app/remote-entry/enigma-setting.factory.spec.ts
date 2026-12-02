import { buildEnigmaSetting } from './enigma-setting.factory';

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
