import { Component, computed, input, output, signal } from '@angular/core';
import { ALPHABET, AboutComponent, CipherConfigurator, SectionComponent } from '@conundrum/cipher-kit';
import { ChosenModelComponent } from './components/chosen-model.component';
import { ModelPickerComponent } from './components/model-picker.component';
import { PairsEditorComponent } from './components/pairs-editor.component';
import { PlugboardComponent } from './components/plugboard.component';
import { RingsReflectorComponent } from './components/rings-reflector.component';
import { UhrComponent } from './components/uhr.component';
import { WheelOrderComponent } from './components/wheel-order.component';
import { EnigmaCatalog, hasRewirableReflector, modelOf } from './models/enigma-catalog';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { KeySheetPipe } from './models/key-sheet.pipe';
import { withModel } from './models/machine-parts';
import { boardSummary, extrasSummary, modelsSummary, ringsSummary, ukwDIncomplete } from './models/section-summaries';

/**
 * Edits everything on an Enigma key sheet. The model, the rotors with their starts and the plugboard's pairs are
 * always on show; the rest is in sections that stay closed until they are wanted (D-10), each saying what it holds.
 */
@Component({
  selector: 'enigma-configurator',
  imports: [
    AboutComponent,
    ChosenModelComponent,
    KeySheetPipe,
    ModelPickerComponent,
    PairsEditorComponent,
    PlugboardComponent,
    RingsReflectorComponent,
    SectionComponent,
    UhrComponent,
    WheelOrderComponent,
  ],
  template: `
    @if (catalog().about; as about) {
      <cipher-about heading="About the Enigma machine" [about]="about" page="ciphers/enigma.html" />
    }

    <section>
      <h3>Model</h3>
      <enigma-chosen-model [model]="model()" />
      <cipher-section heading="Change model" [summary]="modelsLine()">
        <enigma-model-picker [models]="catalog().models" [selected]="model()" (modelChange)="pickModel($event)" />
      </cipher-section>
    </section>

    <section>
      <h3>Rotors and start <small>Walzenlage · Grundstellung</small></h3>
      <enigma-wheel-order [setting]="setting()" [model]="model()" [numbers]="numbers()" (settingChange)="settingChange.emit($event)" />
    </section>

    @if (model()?.hasPlugboard ?? true) {
      <section>
        <h3>Plugboard pairs <small>Steckerbrett</small></h3>
        <enigma-pairs-editor
          field="Plugboard pairs"
          [headed]="true"
          [pairs]="setting().plugboard"
          [max]="maxCables()"
          (pairsChange)="change({ plugboard: $event })"
        />
        <cipher-section heading="Plugboard board" [summary]="board().text" [changed]="board().changed">
          <enigma-plugboard
            label="Plugboard"
            [numbered]="!!setting().uhr"
            [pairs]="setting().plugboard"
            [max]="maxCables()"
            (pairsChange)="change({ plugboard: $event })"
          />
        </cipher-section>
      </section>
    }

    <cipher-section heading="Rings and reflector" [summary]="rings().text" [changed]="rings().changed">
      <enigma-rings-reflector
        [setting]="setting()"
        [model]="model()"
        [numbers]="numbers()"
        (numbersChange)="numbers.set($event)"
        (settingChange)="settingChange.emit($event)"
      />
    </cipher-section>

    @if (model()?.uhrAllowed || rewirable()) {
      <cipher-section heading="Uhr and UKW-D" [summary]="extras().text" [changed]="extras().changed" [problem]="extras().problem">
        @if (model()?.uhrAllowed) {
          <enigma-uhr
            [uhr]="setting().uhr"
            [reference]="catalog().uhr"
            [cables]="setting().plugboard.length"
            (uhrChange)="change({ uhr: $event })"
          />
        }
        @if (rewirable()) {
          <enigma-pairs-editor
            field="UKW-D pairs"
            [rows]="reflectorRows()"
            [pairs]="reflectorPairs()"
            [max]="catalog().ukwD.pairCount"
            [random]="catalog().ukwD.pairCount"
            (pairsChange)="setReflectorPairs($event)"
          />
          @if (unwired()) {
            <p class="warning" role="alert">The UKW-D needs all {{ catalog().ukwD.pairCount }} cables.</p>
          }
          <p>The letters are the German ones, as on a key sheet; {{ fixedPair() }} are always connected, so they have no sockets.</p>
          <enigma-plugboard
            label="UKW-D"
            [rows]="reflectorRows()"
            [pairs]="reflectorPairs()"
            [max]="catalog().ukwD.pairCount"
            (pairsChange)="setReflectorPairs($event)"
          />
        }
      </cipher-section>
    }

    <p class="key-sheet">{{ setting() | keySheet }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 16px; }
    section { display: flex; flex-direction: column; gap: 12px; padding-top: 14px; border-top: 1px solid var(--line); }
    h3 { margin: 0; font-size: 15px; }
    h3 small { margin-left: 6px; font-weight: 400; color: var(--faint); }
    p { margin: 0; font-size: 12px; color: var(--muted); }
    .warning { color: var(--err); }
    .key-sheet { font-family: var(--mono); color: var(--amber); overflow-wrap: anywhere; }
  `,
})
export class EnigmaConfiguratorComponent implements CipherConfigurator<EnigmaMachineSetting, EnigmaCatalog> {
  readonly setting = input.required<EnigmaMachineSetting>();
  readonly catalog = input.required<EnigmaCatalog>();
  readonly settingChange = output<EnigmaMachineSetting>();

  /** Whether the rings and starts show as 01-26. The switch is under "Rings and reflector", and goes for the whole form. */
  protected readonly numbers = signal(false);

  protected readonly model = computed(() => modelOf(this.setting(), this.catalog()));
  protected readonly rewirable = computed(() => hasRewirableReflector(this.setting(), this.model()));
  protected readonly fixedPair = computed(() => [...this.catalog().ukwD.fixedPair].join(' and '));
  /** The UKW-D's sockets: every letter but the fixed pair, in three rows. */
  protected readonly reflectorRows = computed(() => {
    const { fixedPair } = this.catalog().ukwD;
    const letters = [...ALPHABET].filter((letter) => !fixedPair.includes(letter)).join('');
    return [letters.slice(0, 8), letters.slice(8, 16), letters.slice(16)];
  });
  protected readonly reflectorPairs = computed(() => this.setting().reflector.pairs ?? []);
  /** With an Uhr attached, the plugboard takes the Uhr's cables and no more. */
  protected readonly maxCables = computed(() => (this.setting().uhr ? this.catalog().uhr.cables : (this.model()?.maxPlugPairs ?? 13)));

  // What each closed section says is inside it.
  protected readonly modelsLine = computed(() => modelsSummary(this.catalog().models));
  protected readonly board = computed(() => boardSummary(this.setting().plugboard));
  protected readonly rings = computed(() => ringsSummary(this.setting(), this.model()));
  protected readonly extras = computed(() => extrasSummary(this.setting(), this.model(), this.catalog()));
  protected readonly unwired = computed(() => ukwDIncomplete(this.reflectorPairs(), this.catalog().ukwD));

  protected change(change: Partial<EnigmaMachineSetting>): void {
    this.settingChange.emit({ ...this.setting(), ...change });
  }

  protected pickModel(id: string): void {
    const model = this.catalog().models.find((m) => m.id === id);
    if (model && model !== this.model()) {
      this.settingChange.emit(withModel(this.setting(), model));
    }
  }

  protected setReflectorPairs(pairs: string[]): void {
    this.change({ reflector: { ...this.setting().reflector, pairs } });
  }
}
