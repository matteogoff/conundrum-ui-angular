import { EnigmaMachineSetting } from './enigma-setting';

/** Where the wheels are. */
export interface EnigmaState {
  /** The rotor window letters, left to right. */
  positions: string;
  /** The reflector's window letter, on a model whose reflector can be set. */
  reflectorPosition?: string;
  /** How many letters the machine has counted since the start, on a model with a counter. The server has no part in it. */
  count?: number;
}

/** The body of `POST /api/v2/ciphers/enigma/keys`. */
export interface EnigmaKeysRequest {
  setting: EnigmaMachineSetting;
  positions: string;
  reflectorPosition?: string;
  input: string;
}

export function keysRequest(
  setting: EnigmaMachineSetting,
  { positions, reflectorPosition }: EnigmaState,
  input: string,
): EnigmaKeysRequest {
  return { setting, positions, reflectorPosition, input };
}

/** Where the wheels are after a key, and what the counter says. A bypass character doesn't move the machine. */
export function stateAfter(step: EnigmaKeyStep, count: number | undefined): EnigmaState {
  return {
    positions: step.positions,
    reflectorPosition: step.reflectorPosition ?? undefined,
    count: count === undefined || !step.path.length ? count : count + 1,
  };
}

export interface EnigmaKeysResponse {
  steps: EnigmaKeyStep[];
  positions: string;
  reflectorPosition: string | null;
}

/** One key press. Mirrors the server's `EnigmaKeyStepDto`; the plug-in keeps it whole as the step's trace. */
export interface EnigmaKeyStep {
  input: string;
  output: string;
  positions: string;
  reflectorPosition: string | null;
  /** Indices, left to right, of the rotors that moved before the signal passed. */
  steppedRotors: number[];
  doubleStep: boolean;
  reflectorStepped: boolean;
  /** Empty for a bypass character. */
  path: SignalStage[];
}

/** The letter the signal has reached after passing a part. */
export interface SignalStage {
  part: 'Plugboard' | 'EntryWheel' | 'Rotor' | 'Reflector';
  name: string;
  /** A rotor's index, left to right. */
  slot: number | null;
  letter: string;
  /** Whether this is on the way back from the reflector. */
  returning: boolean;
}
