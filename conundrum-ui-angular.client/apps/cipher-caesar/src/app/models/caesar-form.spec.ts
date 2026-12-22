import { sampleCatalog } from '../testing/caesar-samples';
import { mapLine, mapProblem, matchingPreset, missingLetters, shiftHint, stepLine } from './caesar-form';

const PLAIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const { presets } = sampleCatalog;

describe('matchingPreset', () => {
  it.each(presets)('finds $name by its map, starting position and step', (preset) => {
    expect(matchingPreset({ ...preset }, presets)).toBe(preset);
  });

  it.each([{ map: 'KRYPTOSABCDEFGHIJLMNQUVWXZ' }, { startingPosition: 'E' }, { step: 2 }])('finds none once the setting has %o', (change) => {
    expect(matchingPreset({ ...presets[0], ...change }, presets)).toBeUndefined();
  });

  it('reads a missing step as 1, in the setting and in a preset cached before there was one', () => {
    const [, identity] = presets;

    expect(matchingPreset({ ...identity, step: undefined }, presets)).toBe(identity);
    expect(matchingPreset(identity, [{ ...identity, step: undefined }])).toMatchObject({ name: 'Identity' });
    expect(matchingPreset({ ...presets[0], step: undefined }, presets)).toBeUndefined();
  });

  it('takes the first of two that are the same, and none from an empty list', () => {
    const twin = { ...presets[0], name: 'Twin' };

    expect(matchingPreset(presets[0], [twin, presets[0]])).toBe(twin);
    expect(matchingPreset(presets[0], [])).toBeUndefined();
  });
});

describe('shiftHint', () => {
  it.each([
    ['A', 'A = 0. A is 0, B is 1, and so on.'],
    ['D', 'D = 3. A is 0, B is 1, and so on.'],
    ['Z', 'Z = 25. A is 0, B is 1, and so on.'],
  ])('gives the number of %s', (letter, hint) => {
    expect(shiftHint(letter)).toBe(hint);
  });

  it.each(['', 'd', 'AB', '?'])('says nothing for "%s", which is no letter of the wheel', (text) => {
    expect(shiftHint(text)).toBe('');
  });
});

describe('missingLetters and mapProblem', () => {
  it('finds nothing wrong with a map that has every letter', () => {
    expect(missingLetters(PLAIN)).toBe('');
    expect(mapProblem('ZYXWVUTSRQPONMLKJIHGFEDCBA')).toBe('');
  });

  it.each([
    ['BBCDEFGHIJKLMNOPQRSTUVWXYZ', 'A'],
    ['ABCDEFGHIJKLMNOPQRSTUVWX', 'YZ'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXY1', 'Z'],
    ['', PLAIN],
  ])('names the letters that "%s" lacks, as one problem', (map, missing) => {
    expect(missingLetters(map)).toBe(missing);
    expect(mapProblem(map)).toBe('1 problem');
  });
});

describe('mapLine', () => {
  it('says in words that the plain alphabet is not mixed', () => {
    expect(mapLine(PLAIN)).toEqual({ text: 'A to Z, not mixed', changed: false });
  });

  it('shows the first 14 letters of any other map, as something that was set', () => {
    expect(mapLine('KRYPTOSABCDEFGHIJLMNQUVWXZ')).toEqual({ text: 'Map KRYPTOSABCDEFG…', changed: true });
    expect(mapLine('ZYXWVUTSRQPONMLKJIHGFEDCBA')).toEqual({ text: 'Map ZYXWVUTSRQPONM…', changed: true });
  });

  it('shows the whole of a map that is still short', () => {
    expect(mapLine('KRYPTOS')).toEqual({ text: 'Map KRYPTOS', changed: true });
  });
});

describe('stepLine', () => {
  it('says that a step of 0 leaves the shift where it is', () => {
    expect(stepLine(0)).toEqual({ text: 'Step 0: the shift stays put', changed: false });
  });

  it.each([
    [1, 'Step 1: the shift moves on by 1 before every letter'],
    [25, 'Step 25: the shift moves on by 25 before every letter'],
  ])('says how far a step of %i moves the shift', (step, text) => {
    expect(stepLine(step)).toEqual({ text, changed: true });
  });
});
