import { Component, linkedSignal, signal } from '@angular/core';
import { CipherMachineMessage } from '@conundrum/cipher-kit';
import { VigenereConfiguratorComponent } from './vigenere-configurator.component';
import { VigenereMachineComponent } from './vigenere-machine.component';
import { VigenereSetting, VigenereState } from './models/vigenere';
import { plugin } from './plugin';
import { sampleCatalog } from './testing/vigenere-samples';

/**
 * Both of the plug-in's components with sample data, for working on them with `nx serve cipherVigenere`. There is no
 * API here: every key gives the same answer.
 */
@Component({
  selector: 'vigenere-preview',
  imports: [VigenereConfiguratorComponent, VigenereMachineComponent],
  template: `
    <h1>Vigenère plug-in preview</h1>
    <fieldset>
      <legend>Configurator</legend>
      <vigenere-configurator [setting]="setting()" [catalog]="catalog" (settingChange)="setting.set($event)" />
    </fieldset>
    <h2>Machine view</h2>
    <vigenere-machine [message]="message()" [catalog]="catalog" [locked]="!!message().lastStep" (press)="answer($event)" (setStart)="start($event)" />
  `,
  styles: `:host { display: block; max-width: 60rem; margin: 0 auto; padding: 1rem; }`,
})
export class PreviewComponent {
  protected readonly catalog = sampleCatalog;
  protected readonly setting = signal(plugin.newSetting(sampleCatalog));

  protected readonly message = linkedSignal<CipherMachineMessage<VigenereSetting, VigenereState>>(() => {
    const key = this.setting();
    const startState = plugin.startState(key, sampleCatalog);
    return { key, startState, state: startState };
  });

  protected start(startState: VigenereState): void {
    this.message.update((message) => ({ ...message, startState, state: startState }));
  }

  protected answer(input: string): void {
    const response = { steps: [{ input, output: 'B', upcomingKey: 'EMONL' }] };
    const [lastStep] = plugin.readKeys(response, this.message().state);
    this.message.update((message) => ({ ...message, state: lastStep.state, lastStep }));
  }
}
