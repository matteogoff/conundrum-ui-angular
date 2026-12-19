import { EnigmaMachineSetting } from './enigma-setting';

/** Where the wheels are. */
export interface EnigmaState {
  /** The rotor window letters, left to right. */
  positions: string;
  /** The reflector's window letter, on a model whose reflector can be set. */
  reflectorPosition?: string;
}

/** The body of `POST /api/v2/ciphers/enigma/keys`. */
export interface EnigmaKeysRequest extends EnigmaState {
  setting: EnigmaMachineSetting;
  input: string;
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
