import { letterAt } from '@conundrum/cipher-kit';
import { EnigmaState } from './enigma-keys';

/**
 * The wartime way to give every message a start of its own. The sender picks a base position (the Grundstellung) and a
 * message key, and enciphers the key from the base position into the indicator. The base position and the indicator go
 * out in front of the message; the receiver works the other way round.
 */
export interface MessageKeyProcedure {
  role: 'sending' | 'receiving';
  /** The base position. It is sent in clear. */
  base: string;
  /** The positions the message starts from. */
  key: string;
  /** The key, enciphered from the base position. */
  indicator: string;
}

export const NEW_PROCEDURE: MessageKeyProcedure = { role: 'sending', base: '', key: '', indicator: '' };

/** The letters in all the windows that can be set, from left to right. */
export function windowLetters({ reflectorPosition = '', positions }: EnigmaState): string {
  return reflectorPosition + positions;
}

/** The state with other letters in its windows. */
export function withWindowLetters(state: EnigmaState, letters: string): EnigmaState {
  const rotors = letters.length - state.positions.length;
  return state.reflectorPosition
    ? { ...state, reflectorPosition: letters.slice(0, rotors), positions: letters.slice(rotors) }
    : { ...state, positions: letters };
}

/** An operator's choice. */
export function randomLetters(count: number): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(count)), (n) => letterAt(n % 26)).join('');
}
