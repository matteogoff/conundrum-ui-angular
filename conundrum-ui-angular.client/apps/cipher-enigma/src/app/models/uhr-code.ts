import { UhrReference } from './enigma-catalog';

/*
 * The Uhr's position as it was sent from November 1944: four letters, two for the tens and two for the units. Several
 * letters stand for each digit, so one position can be written in many ways.
 */

/** One way to write the position. */
export function writeUhrCode(position: number, { tensCode, unitsCode }: UhrReference): string {
  const [tens] = tensCode[Math.floor(position / 10)];
  const [units] = unitsCode[position % 10];
  return tens + tens + units + units;
}

/** The position a code stands for, or `null` when it isn't one. */
export function readUhrCode(code: string, { tensCode, unitsCode }: UhrReference): number | null {
  const letters = [...code.toUpperCase().replace(/[^A-Z]/g, '')];
  const [tens, tens2, units, units2] = letters.map((letter, i) => (i < 2 ? tensCode : unitsCode).findIndex((group) => group.includes(letter)));
  const valid = letters.length === 4 && tens >= 0 && tens === tens2 && units >= 0 && units === units2;
  return valid ? tens * 10 + units : null;
}
