import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ALPHABET, CipherConfigurator } from '@conundrum/cipher-kit';
import { ModelPickerComponent } from './components/model-picker.component';
import { PairsEditorComponent } from './components/pairs-editor.component';
import { UhrComponent } from './components/uhr.component';
import { WheelOrderComponent } from './components/wheel-order.component';
import { EnigmaCatalog, hasRewirableReflector, modelOf } from './models/enigma-catalog';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { parseStartLetters, startLetters, withStartLetters } from './models/enigma-setting.factory';
import { KeySheetPipe } from './models/key-sheet.pipe';
import { withModel } from './models/machine-parts';

/**
 * Edits everything on an Enigma key sheet: the model, the wheels, the reflector and the plugboard. The text fields and
 * the wheels and boards show the same setting, so either can be used.
 */
@Component({
  selector: 'enigma-configurator',
  imports: [FormsModule, KeySheetPipe, ModelPickerComponent, PairsEditorComponent, UhrComponent, WheelOrderComponent],
  template: `
    <section>
      <h3>Model</h3>
      <enigma-model-picker [models]="catalog().models" [selected]="model()" (modelChange)="pickModel($event)" />
    </section>

    <section>
      <h3>Wheels <small>Walzenlage · Ringstellung · Grundstellung</small></h3>
      <enigma-wheel-order [setting]="setting()" [model]="model()" (settingChange)="settingChange.emit($event)" />
      <label>
        Starting positions
        <input
          autocomplete="off"
          spellcheck="false"
          [attr.maxlength]="setting().rotors.length"
          [ngModel]="startText()"
          (ngModelChange)="typeStart($event)"
        />
      </label>
    </section>

    @if (rewirable()) {
      <section>
        <h3>UKW-D wiring <small>Umkehrwalze Dora</small></h3>
        <enigma-pairs-editor
          field="UKW-D pairs"
          board="UKW-D"
          [rows]="reflectorRows()"
          [pairs]="setting().reflector.pairs ?? []"
          [max]="catalog().ukwD.pairCount"
          [random]="catalog().ukwD.pairCount"
          (pairsChange)="setReflectorPairs($event)"
        >
          <p>
            It needs all {{ catalog().ukwD.pairCount }} cables. The letters are the German ones, as on a key sheet;
            {{ fixedPair() }} are always connected, so they have no sockets.
          </p>
        </enigma-pairs-editor>
      </section>
    }

    @if (model()?.hasPlugboard ?? true) {
      <section>
        <h3>Plugboard <small>Steckerbrett</small></h3>
        <enigma-pairs-editor
          field="Plugboard pairs"
          board="Plugboard"
          [pairs]="setting().plugboard"
          [max]="setting().uhr ? catalog().uhr.cables : (model()?.maxPlugPairs ?? 13)"
          [numbered]="!!setting().uhr"
          (pairsChange)="change({ plugboard: $event })"
        >
          @if (model()?.uhrAllowed) {
            <enigma-uhr
              [uhr]="setting().uhr"
              [reference]="catalog().uhr"
              [cables]="setting().plugboard.length"
              (uhrChange)="change({ uhr: $event })"
            />
          }
        </enigma-pairs-editor>
      </section>
    }

    <p class="key-sheet">{{ setting() | keySheet }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    section { display: flex; flex-direction: column; gap: 12px; padding-top: 14px; border-top: 1px solid var(--line); }
    h3 { margin: 0; font-size: 15px; }
    h3 small { margin-left: 6px; font-weight: 400; color: var(--faint); }
    label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
    input { font-family: var(--mono); letter-spacing: 0.04em; color: var(--text); text-transform: uppercase; }
    p { margin: 0; font-size: 12px; color: var(--muted); }
    .key-sheet { font-family: var(--mono); color: var(--amber); overflow-wrap: anywhere; }
  `,
})
export class EnigmaConfiguratorComponent implements CipherConfigurator<EnigmaMachineSetting, EnigmaCatalog> {
  readonly setting = input.required<EnigmaMachineSetting>();
  readonly catalog = input.required<EnigmaCatalog>();
  readonly settingChange = output<EnigmaMachineSetting>();

  protected readonly model = computed(() => modelOf(this.setting(), this.catalog()));
  protected readonly rewirable = computed(() => hasRewirableReflector(this.setting(), this.model()));
  protected readonly fixedPair = computed(() => [...this.catalog().ukwD.fixedPair].join(' and '));
  /** The UKW-D's sockets: every letter but the fixed pair, in three rows. */
  protected readonly reflectorRows = computed(() => {
    const { fixedPair } = this.catalog().ukwD;
    const letters = [...ALPHABET].filter((letter) => !fixedPair.includes(letter)).join('');
    return [letters.slice(0, 8), letters.slice(8, 16), letters.slice(16)];
  });

  /** As `keptText`, but another number of wheels writes the letters out again: "AAA" would also do for four. */
  protected readonly startText = linkedSignal<string, string>({
    source: () => startLetters(this.setting()),
    computation: (letters, previous) =>
      previous?.source.length === letters.length && parseStartLetters(previous.value, letters.length) === letters
        ? previous.value
        : letters,
  });

  protected change(change: Partial<EnigmaMachineSetting>): void {
    this.settingChange.emit({ ...this.setting(), ...change });
  }

  protected pickModel(id: string): void {
    const model = this.catalog().models.find((m) => m.id === id);
    if (model && model !== this.model()) {
      this.settingChange.emit(withModel(this.setting(), model));
    }
  }

  protected typeStart(text: string): void {
    this.startText.set(text);
    this.settingChange.emit(withStartLetters(this.setting(), parseStartLetters(text, this.setting().rotors.length)));
  }

  protected setReflectorPairs(pairs: string[]): void {
    this.change({ reflector: { ...this.setting().reflector, pairs } });
  }
}
