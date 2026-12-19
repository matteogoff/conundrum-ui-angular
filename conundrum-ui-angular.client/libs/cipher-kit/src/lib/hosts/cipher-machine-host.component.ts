import {
  Component,
  ViewContainerRef,
  computed,
  input,
  inputBinding,
  linkedSignal,
  output,
  outputBinding,
  viewChild,
} from '@angular/core';
import type { CipherMachineMessage } from '../cipher-plugin';
import { PLUGIN_HOST_STYLES, PLUGIN_HOST_TEMPLATE, loadPlugin, renderPlugin } from './plugin-host';

/** Draws a message's machine, whatever its type, with the machine view from that type's plug-in. */
@Component({
  selector: 'cipher-machine-host',
  template: PLUGIN_HOST_TEMPLATE,
  styles: PLUGIN_HOST_STYLES,
})
export class CipherMachineHostComponent {
  readonly message = input.required<CipherMachineMessage>();
  /** Whether the start state can no longer change. */
  readonly locked = input(false);

  readonly press = output<string>();
  readonly setStart = output<unknown>();

  private readonly outlet = viewChild('outlet', { read: ViewContainerRef });
  private readonly type = computed(() => this.message().key.type);

  protected readonly loaded = loadPlugin(this.type);

  constructor() {
    renderPlugin(this.loaded, this.outlet, (outlet, plugin, catalog) => {
      // While the host moves on to another type, this view keeps the last message it understands.
      const own = linkedSignal<CipherMachineMessage, CipherMachineMessage>({
        source: this.message,
        computation: (message, previous) => (message.key.type === plugin.type || !previous ? message : previous.value),
      });
      outlet.createComponent(plugin.machine, {
        bindings: [
          inputBinding('message', own),
          inputBinding('catalog', () => catalog),
          inputBinding('locked', this.locked),
          outputBinding<string>('press', (key) => this.press.emit(key)),
          outputBinding<unknown>('setStart', (state) => {
            // The page owns the lock: a plug-in that forgets to check can't get past it.
            if (!this.locked()) {
              this.setStart.emit(state);
            }
          }),
        ],
      });
    });
  }
}
