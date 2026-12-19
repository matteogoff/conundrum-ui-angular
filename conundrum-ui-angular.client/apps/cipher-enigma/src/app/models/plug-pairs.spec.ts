import { connect, parsePairs, plugged, unplug } from './plug-pairs';

describe('plugboard pairs', () => {
  it('splits typed pairs on spaces and commas, keeping wrong ones for the server to explain', () => {
    expect(parsePairs(' ab, cd  ee f')).toEqual(['AB', 'CD', 'EE', 'F']);
  });

  it('draws only pairs that a cable could make', () => {
    expect(plugged(['AB', 'C', 'DD', 'BE', 'FGH', 'XY'])).toEqual([
      { pair: 'AB', index: 0 },
      { pair: 'XY', index: 5 },
    ]);
  });

  it('connects two letters, pulling out the cables they had', () => {
    expect(connect(['AB', 'CD', 'EF'], 'B', 'C', 13)).toEqual(['EF', 'BC']);
  });

  it('changes nothing for one letter with itself, or when the board is full', () => {
    const pairs = ['AB', 'CD'];

    expect(connect(pairs, 'X', 'X', 13)).toBe(pairs);
    expect(connect(pairs, 'X', 'Y', 2)).toBe(pairs);
    expect(connect(pairs, 'A', 'Y', 2)).toEqual(['CD', 'AY']);
  });

  it('unplugs by either letter', () => {
    expect(unplug(['AB', 'CD'], 'D')).toEqual(['AB']);
  });
});
