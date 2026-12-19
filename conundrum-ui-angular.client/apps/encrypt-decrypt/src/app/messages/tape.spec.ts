import { inGroups, segments } from './tape';

describe('tape', () => {
  it('writes letters in groups of five', () => {
    expect([inGroups(''), inGroups('ABCDE'), inGroups('ABCDEFG')]).toEqual(['', 'ABCDE', 'ABCDE FG']);
  });

  it('leaves text with bypass characters as it is', () => {
    expect(inGroups('HELLO-THERE ALL')).toBe('HELLO-THERE ALL');
  });

  it('is cut up at its marks', () => {
    const marks = [{ at: 2, text: 'reset' }, { at: 4, text: 're-key' }];

    expect(segments({ input: 'ABCD', output: 'abcd', marks })).toEqual([
      { mark: undefined, input: 'AB', output: 'ab' },
      { mark: 'reset', input: 'CD', output: 'cd' },
      { mark: 're-key', input: '', output: '' },
    ]);
    expect(segments({ input: 'A', output: 'a', marks: [{ at: 0, text: 'trimmed' }] })).toEqual([{ mark: 'trimmed', input: 'A', output: 'a' }]);
    expect(segments({ input: '', output: '', marks: [] })).toHaveLength(1);
  });
});
