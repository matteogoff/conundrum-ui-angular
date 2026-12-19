import { Component, linkedSignal, signal } from '@angular/core';
import { CipherGateway, CipherMachineMessage } from '@conundrum/cipher-kit';
import { of } from 'rxjs';
import { EnigmaConfiguratorComponent } from './enigma-configurator.component';
import { EnigmaMachineComponent } from './enigma-machine.component';
import { EnigmaState } from './models/enigma-keys';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { plugin } from './plugin';
import { sampleCatalog, sampleStep } from './testing/enigma-samples';

/**
 * Both of the plug-in's components with sample data, for working on them with `nx serve cipherEnigma`. There is no
 * API here: every key gives the same answer.
 */
@Component({
  selector: 'enigma-preview',
  providers: [{ provide: CipherGateway, useValue: { keys: () => of({ steps: [sampleStep, sampleStep, sampleStep] }) } }],
  imports: [EnigmaConfiguratorComponent, EnigmaMachineComponent],
  template: `
    <h1>Enigma plug-in preview</h1>
    <fieldset>
      <legend>Configurator</legend>
      <enigma-configurator [setting]="setting()" [catalog]="catalog" (settingChange)="setting.set($event)" />
    </fieldset>
    <h2>Machine view</h2>
    <enigma-machine [message]="message()" [catalog]="catalog" [locked]="!!message().lastStep" (press)="answer($event)" (setStart)="start($event)" (procedureChange)="keep($event)" />
  `,
  styles: `:host { display: block; max-width: 60rem; margin: 0 auto; padding: 1rem; }`,
})
export class PreviewComponent {
  protected readonly catalog = sampleCatalog;
  protected readonly setting = signal({ ...plugin.newSetting(sampleCatalog), plugboard: ['AV', 'BS', 'CG'] });

  protected readonly message = linkedSignal<CipherMachineMessage<EnigmaMachineSetting, EnigmaState>>(() => {
    const key = this.setting();
    const startState = plugin.startState(key, sampleCatalog);
    return { key, startState, state: startState };
  });

  protected start(startState: EnigmaState): void {
    this.message.update((message) => ({ ...message, startState, state: startState }));
  }

  protected keep(procedure: unknown): void {
    this.message.update((message) => ({ ...message, procedure }));
  }

  protected answer(input: string): void {
    const [lastStep] = plugin.readKeys({ steps: [{ ...sampleStep, input }] }, this.message().state);
    this.message.update((message) => ({ ...message, state: lastStep.state, lastStep }));
  }
}
