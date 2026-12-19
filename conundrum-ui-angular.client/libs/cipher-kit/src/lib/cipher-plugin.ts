import { InputSignal, OutputEmitterRef, Type } from '@angular/core';
import type { CipherSettingBase } from '@conundrum/shared-domain';

/** Which way a message runs. Only a cipher that isn't reciprocal cares. */
export type CipherDirection = 'encrypt' | 'decrypt';

export const DIRECTIONS: readonly { value: CipherDirection; name: string }[] = [
  { value: 'encrypt', name: 'Encrypt' },
  { value: 'decrypt', name: 'Decrypt' },
];

export interface CipherKeysOptions {
  /** Overrides the direction in the state, for a cipher that isn't reciprocal. */
  direction?: CipherDirection;
}

/** One answered key press. */
export interface CipherKeyStep<TState = unknown> {
  /** The key pressed. */
  readonly input: string;
  /** What it became. */
  readonly output: string;
  /** The machine after this key. */
  readonly state: TState;
  /** What happened on the way, for the machine view to draw. Only the plug-in reads it. */
  readonly trace?: unknown;
}

/** What a machine view needs to know about the message it draws. */
export interface CipherMachineMessage<TSetting extends CipherSettingBase = CipherSettingBase, TState = unknown> {
  /** The message's own copy of its setting. */
  readonly key: TSetting;
  readonly startState: TState;
  readonly state: TState;
  /** The last answered key, for the lamp and the trace. */
  readonly lastStep?: CipherKeyStep<TState>;
  /** What the machine view last sent with `procedureChange`. */
  readonly procedure?: unknown;
}

/** The component that edits a type's settings. It never saves: it reports each change and the page decides. */
export interface CipherConfigurator<TSetting extends CipherSettingBase = CipherSettingBase, TCatalog = unknown> {
  readonly setting: InputSignal<TSetting>;
  readonly catalog: InputSignal<TCatalog>;
  readonly settingChange: OutputEmitterRef<TSetting>;
}

/** The component that draws a type's machine. The page owns the message and decides when the start is locked. */
export interface CipherMachineView<
  TSetting extends CipherSettingBase = CipherSettingBase,
  TState = unknown,
  TCatalog = unknown,
> {
  readonly message: InputSignal<CipherMachineMessage<TSetting, TState>>;
  readonly catalog: InputSignal<TCatalog>;
  /** Whether the start state can no longer change. */
  readonly locked: InputSignal<boolean>;
  /** Whether the operator types on the machine. If not, it shows its wheels but no keys, lamps or traces. */
  readonly typing: InputSignal<boolean>;
  /** A key was pressed. */
  readonly press: OutputEmitterRef<string>;
  /** The operator changed the start state. Never emitted while locked. */
  readonly setStart: OutputEmitterRef<TState>;
  /** Something to keep with the message, for a view that has steps to go through before the first letter. */
  readonly procedureChange?: OutputEmitterRef<unknown>;
}

/**
 * Everything the app needs to know about one cipher type. A cipher remote exposes a `./Plugin` module that exports
 * one of these as `plugin`; nothing outside that remote looks inside its settings, states or traces.
 */
export interface CipherPlugin<
  TSetting extends CipherSettingBase = CipherSettingBase,
  TState = unknown,
  TCatalog = unknown,
> {
  /** The server's discriminator for the type: the `type` of its settings. */
  readonly type: string;
  readonly configurator: Type<CipherConfigurator<TSetting, TCatalog>>;
  readonly machine: Type<CipherMachineView<TSetting, TState, TCatalog>>;

  /** The setting in one line, as on a key sheet. */
  summarize(setting: TSetting): string;
  /** An unnamed setting to start "New setting" from. */
  newSetting(catalog: TCatalog): TSetting;
  /** Where a new message's machine starts. */
  startState(setting: TSetting, catalog: TCatalog): TState;
  /** The body of a keys request: press `input` on the machine `key` from `state`. */
  keysRequest(key: TSetting, state: TState, input: string, options?: CipherKeysOptions): unknown;
  /** The steps in a keys response, one per key, in order. `from` is the state the request started from. */
  readKeys(response: unknown, from: TState): CipherKeyStep<TState>[];
}

/** What a cipher remote's `./Plugin` module exports. */
export interface CipherPluginModule {
  readonly plugin: CipherPlugin;
}
