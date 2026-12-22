import type { CipherPlugin } from '@conundrum/cipher-kit';
import {
  VigenereCatalog,
  VigenereKeysRequest,
  VigenereKeysResponse,
  VigenereSetting,
  VigenereState,
  newVigenereSetting,
  summarize,
} from './models/vigenere';
import { VigenereConfiguratorComponent } from './vigenere-configurator.component';
import { VigenereMachineComponent } from './vigenere-machine.component';

/** Everything the app knows about the Vigenère cipher. Exposed as this remote's `./Plugin`. */
export const plugin: CipherPlugin<VigenereSetting, VigenereState, VigenereCatalog> = {
  type: 'Vigenere',
  configurator: VigenereConfiguratorComponent,
  machine: VigenereMachineComponent,
  summarize,
  newSetting: (catalog) => newVigenereSetting(catalog),
  startState: (setting) => ({ upcomingKey: setting.key, direction: 'encrypt' }),

  keysRequest: (setting, state, input, options): VigenereKeysRequest => ({
    setting,
    upcomingKey: state.upcomingKey,
    direction: options?.direction ?? state.direction,
    input,
  }),

  readKeys: (response, { direction }) =>
    (response as VigenereKeysResponse).steps.map(({ input, output, upcomingKey }) => ({
      input,
      output,
      state: { upcomingKey, direction },
    })),
};
