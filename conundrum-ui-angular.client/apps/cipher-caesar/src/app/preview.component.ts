import { Component, linkedSignal, signal } from '@angular/core';
import { CipherMachineMessage } from '@conundrum/cipher-kit';
import { CaesarConfiguratorComponent } from './caesar-configurator.component';
import { CaesarMachineComponent } from './caesar-machine.component';
import { CaesarSetting, CaesarState } from './models/caesar';
import { plugin } from './plugin';
import { sampleCatalog } from './testing/caesar-samples';

/**
 * Both of the plug-in's components with sample data, for working on them with `nx serve cipherCaesar`. There is no
 * API here: every key gives the same answer.
 */
@Component({
  selector: 'caesar-preview',
  imports: [CaesarConfiguratorComponent, CaesarMachineComponent],
  template: `
    <h1>Caesar plug-in preview</h1>
    <fieldset>
      <legend>Configurator</legend>
      <caesar-configurator [setting]="setting()" [catalog]="catalog" (settingChange)="setting.set($event)" />
    </fieldset>
    <h2>Machine view</h2>
    <caesar-machine [message]="message()" [catalog]="catalog" [locked]="!!message().lastStep" (press)="answer($event)" (setStart)="start($event)" />
  `,
  styles: `:host { display: block; max-width: 60rem; margin: 0 auto; padding: 1rem; }`,
})
export class PreviewComponent {
  protected readonly catalog = sampleCatalog;
  protected readonly setting = signal(plugin.newSetting(sampleCatalog));

  protected readonly message = linkedSignal<CipherMachineMessage<CaesarSetting, CaesarState>>(() => {
    const key = this.setting();
    const startState = plugin.startState(key, sampleCatalog);
    return { key, startState, state: startState };
  });

  protected start(startState: CaesarState): void {
    this.message.update((message) => ({ ...message, startState, state: startState }));
  }

  protected answer(input: string): void {
    const response = { steps: [{ input, output: 'B', position: 'B' }] };
    const [lastStep] = plugin.readKeys(response, this.message().state);
    this.message.update((message) => ({ ...message, state: lastStep.state, lastStep }));
  }
}
