import { CipherSettingBase } from './cipher-setting';

/** One answered key press, as a cipher's plug-in reads it from the server's answer. */
export interface MessageStep {
  readonly input: string;
  readonly output: string;
  /** The machine after this key. Only the plug-in reads it. */
  readonly state: unknown;
  readonly trace?: unknown;
}

/** A note on the tape, before the letter at `at`. */
export interface TapeMark {
  at: number;
  text: string;
}

/**
 * One machine on the Messages page, with its own copy of a saved setting. The states belong to the plug-in for the
 * key's type; nothing else looks inside them.
 */
export interface Message {
  id: string;
  title: string;
  /** Which of the tab colours it has. */
  color: number;
  /** The saved setting it was started from. */
  source: { settingId: string; name: string; revision?: number };
  /** The message's own copy of that setting, so that a later edit can't change the cipher halfway through. */
  key: CipherSettingBase;
  /** Can only change while the message has no letters: see {@link isLocked}. */
  startState: unknown;
  /** The machine after the last answered key. */
  state: unknown;
  tape: { input: string; output: string; marks: TapeMark[] };
  /** The state before each key that can still be undone, oldest first. */
  history: unknown[];
  /** Typed, but not answered by the server yet. */
  pending: string;
  /** Goes up whenever the machine is moved by anything but a key, which makes answers still on their way useless. */
  epoch: number;
  /** The last answered key, for the lamp and the trace. */
  lastStep?: MessageStep;
  /** What the plug-in wants to keep with the message, such as the steps of a message-key procedure. */
  procedure?: unknown;
  /** The revision of the saved setting that the user chose not to take over. */
  keptRevision?: number;
}

/** Whether the start can no longer change: the message has letters, answered or not. */
export function isLocked(message: Message): boolean {
  return message.tape.input !== '' || message.pending !== '';
}
