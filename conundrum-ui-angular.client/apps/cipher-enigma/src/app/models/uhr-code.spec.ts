import { sampleCatalog } from '../testing/enigma-samples';
import { readUhrCode, writeUhrCode } from './uhr-code';

const { uhr } = sampleCatalog;

describe('Uhr code', () => {
  it('reads back every position it writes', () => {
    const positions = Array.from({ length: uhr.positions }, (_, i) => i);

    expect(positions.map((position) => readUhrCode(writeUhrCode(position, uhr), uhr))).toEqual(positions);
  });

  it('reads any of the letters that stand for a digit', () => {
    expect(readUhrCode('kihg', uhr)).toBe(12);
  });

  it.each(['', 'GIF', 'GNFH', 'GIFA', 'GIFHH'])('refuses %j', (code) => {
    expect(readUhrCode(code, uhr)).toBeNull();
  });
});
