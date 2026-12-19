import type { CipherPlugin } from '@conundrum/cipher-kit';
import { CaesarConfiguratorComponent } from './caesar-configurator.component';
import { CaesarMachineComponent } from './caesar-machine.component';
import {
  CaesarCatalog,
  CaesarKeysRequest,
  CaesarKeysResponse,
  CaesarSetting,
  CaesarState,
  newCaesarSetting,
  summarize,
} from './models/caesar';

/** Everything the app knows about the Caesar cipher. Exposed as this remote's `./Plugin`. */
export const plugin: CipherPlugin<CaesarSetting, CaesarState, CaesarCatalog> = {
  type: 'Caesar',
  configurator: CaesarConfiguratorComponent,
  machine: CaesarMachineComponent,
  summarize,
  newSetting: (catalog) => newCaesarSetting(catalog),
  startState: (setting) => ({ position: setting.startingPosition, direction: 'encrypt' }),

  keysRequest: (setting, state, input, options): CaesarKeysRequest => ({
    setting,
    position: state.position,
    direction: options?.direction ?? state.direction,
    input,
  }),

  readKeys: (response, { direction }) =>
    (response as CaesarKeysResponse).steps.map(({ input, output, position }) => ({
      input,
      output,
      state: { position, direction },
    })),
};
