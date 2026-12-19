import type { CipherPlugin } from '@conundrum/cipher-kit';
import { EnigmaConfiguratorComponent } from './enigma-configurator.component';
import { EnigmaMachineComponent } from './enigma-machine.component';
import { EnigmaCatalog } from './models/enigma-catalog';
import { EnigmaKeysResponse, EnigmaState, keysRequest, stateAfter } from './models/enigma-keys';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { newEnigmaSetting, startState } from './models/enigma-setting.factory';
import { keySheet } from './models/key-sheet.pipe';

/** Everything the app knows about the Enigma. Exposed as this remote's `./Plugin`. */
export const plugin: CipherPlugin<EnigmaMachineSetting, EnigmaState, EnigmaCatalog> = {
  type: 'Enigma',
  configurator: EnigmaConfiguratorComponent,
  machine: EnigmaMachineComponent,
  summarize: keySheet,
  newSetting: (catalog) => newEnigmaSetting(catalog),
  startState,

  // The direction doesn't matter: the machine is reciprocal.
  keysRequest: (setting, state, input) => keysRequest(setting, state, input),

  readKeys: (response, from) => {
    let { count } = from;
    return (response as EnigmaKeysResponse).steps.map((step) => {
      const state = stateAfter(step, count);
      count = state.count;
      return { input: step.input, output: step.output, state, trace: step };
    });
  },
};
