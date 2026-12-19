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
import type { CipherSettingBase } from '@conundrum/shared-domain';
import { PLUGIN_HOST_STYLES, PLUGIN_HOST_TEMPLATE, loadPlugin, renderPlugin } from './plugin-host';

/** Edits a setting of any type, with the configurator from that type's plug-in. */
@Component({
  selector: 'cipher-configurator-host',
  template: PLUGIN_HOST_TEMPLATE,
  styles: PLUGIN_HOST_STYLES,
})
export class CipherConfiguratorHostComponent {
  readonly setting = input.required<CipherSettingBase>();
  readonly settingChange = output<CipherSettingBase>();

  private readonly outlet = viewChild('outlet', { read: ViewContainerRef });
  private readonly type = computed(() => this.setting().type);

  protected readonly loaded = loadPlugin(this.type);

  constructor() {
    renderPlugin(this.loaded, this.outlet, (outlet, plugin, catalog) => {
      // While the host moves on to another type, this configurator keeps the last setting it understands.
      const own = linkedSignal<CipherSettingBase, CipherSettingBase>({
        source: this.setting,
        computation: (setting, previous) => (setting.type === plugin.type || !previous ? setting : previous.value),
      });
      outlet.createComponent(plugin.configurator, {
        bindings: [
          inputBinding('setting', own),
          inputBinding('catalog', () => catalog),
          outputBinding<CipherSettingBase>('settingChange', (setting) => this.settingChange.emit(setting)),
        ],
      });
    });
  }
}
