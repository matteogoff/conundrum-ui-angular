import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ALPHABET, CipherConfigurator, LetterWheelComponent, keptText, shuffled } from '@conundrum/cipher-kit';
import { AlphabetStripComponent } from './components/alphabet-strip.component';
import { CaesarCatalog, CaesarPreset, CaesarSetting, stepOf, summarize } from './models/caesar';
import { keywordAlphabet } from './models/keyword-alphabet';

/** Edits a Caesar setting: the map, the starting position, the step and the bypass characters. */
@Component({
  selector: 'caesar-configurator',
  imports: [AlphabetStripComponent, FormsModule, LetterWheelComponent],
  template: `
    <label>
      Map
      <input class="map" maxlength="26" autocomplete="off" spellcheck="false" [ngModel]="mapText()" (ngModelChange)="typeMap($event)" />
    </label>
    <div class="presets">
      @for (preset of catalog().presets; track preset.name) {
        <button type="button" [title]="preset.description" (click)="apply(preset)">{{ preset.name }}</button>
      }
      <button type="button" (click)="shuffle()">Random map</button>
    </div>
    <div class="row">
      <label>
        Keyword
        <input class="map" autocomplete="off" spellcheck="false" [ngModel]="keyword()" (ngModelChange)="typeKeyword($event)" />
        <small>Fills in the map: the keyword, then the rest of the alphabet.</small>
      </label>
      @if (catalog().multipliers; as multipliers) {
        <label>
          Multiplier
          <select [ngModel]="multiplier()" (ngModelChange)="multiply($event)">
            @if (multiplier() === null) {
              <option [ngValue]="null">None</option>
            }
            @for (m of multipliers; track m.multiplier) {
              <option [ngValue]="m.multiplier">{{ m.multiplier }}</option>
            }
          </select>
          <small>Fills in the map of an affine cipher, and stops the alphabet moving.</small>
        </label>
      }
    </div>
    <caesar-alphabet-strip [map]="setting().map" [current]="setting().startingPosition" [step]="step()" />
    @if (missing(); as letters) {
      <p class="warning">The map needs each letter once. Missing: {{ letters }}</p>
    }

    <div class="row">
      <cipher-letter-wheel
        label="Starting position"
        caption="Start"
        [value]="setting().startingPosition"
        (valueChange)="change({ startingPosition: $event })"
      />
      <label>
        Step
        <select [ngModel]="step()" (ngModelChange)="change({ step: $event })">
          @for (n of steps; track n) {
            <option [ngValue]="n">{{ n }}</option>
          }
        </select>
        <small>
          @if (step() === 0) {
            The alphabet stays at the start, as in Caesar's own cipher.
          } @else {
            How far the alphabet moves on before every letter.
          }
        </small>
      </label>
      <label>
        Bypass characters
        <input class="mono" autocomplete="off" spellcheck="false" [ngModel]="setting().bypassCharacters" (ngModelChange)="change({ bypassCharacters: $event })" />
        <small>These stay as they are, and don't move the alphabet on.</small>
      </label>
    </div>

    <p class="mono">{{ summary() }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
    input, select { color: var(--text); }
    .mono, .map { font-family: var(--mono); }
    .map { text-transform: uppercase; letter-spacing: 0.18em; }
    .presets { display: flex; flex-wrap: wrap; gap: 8px; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; }
    .row label { flex: 1 1 240px; }
    p { margin: 0; font-size: 12px; color: var(--amber); overflow-wrap: anywhere; }
    .warning { color: var(--err); }
  `,
})
export class CaesarConfiguratorComponent implements CipherConfigurator<CaesarSetting, CaesarCatalog> {
  readonly setting = input.required<CaesarSetting>();
  readonly catalog = input.required<CaesarCatalog>();
  readonly settingChange = output<CaesarSetting>();

  protected readonly mapText = keptText(
    () => this.setting().map,
    (text) => text.toUpperCase(),
  );
  /** What the user typed, for as long as the map is the one it makes. */
  protected readonly keyword = linkedSignal<string, string>({
    source: () => this.setting().map,
    computation: (map, previous) => (previous && keywordAlphabet(previous.value) === map ? previous.value : ''),
  });
  protected readonly step = computed(() => stepOf(this.setting()));
  /** The multiplier, if the setting is an affine cipher: those have an alphabet that stands still. */
  protected readonly multiplier = computed(() =>
    this.step() === 0 ? (this.catalog().multipliers?.find(({ map }) => map === this.setting().map)?.multiplier ?? null) : null,
  );
  protected readonly steps = [...ALPHABET].map((_, i) => i);
  protected readonly missing = computed(() => [...ALPHABET].filter((letter) => !this.setting().map.includes(letter)).join(''));
  protected readonly summary = computed(() => summarize(this.setting()));

  protected change(change: Partial<CaesarSetting>): void {
    this.settingChange.emit({ ...this.setting(), ...change });
  }

  protected apply(preset: CaesarPreset): void {
    this.change({ map: preset.map, startingPosition: preset.startingPosition, step: stepOf(preset) });
  }

  protected typeKeyword(text: string): void {
    this.keyword.set(text);
    this.change({ map: keywordAlphabet(text) });
  }

  protected multiply(multiplier: number): void {
    const map = this.catalog().multipliers?.find((m) => m.multiplier === multiplier)?.map;
    if (map) {
      this.change({ map, step: 0 });
    }
  }

  protected typeMap(text: string): void {
    this.mapText.set(text);
    this.change({ map: text.toUpperCase() });
  }

  protected shuffle(): void {
    this.change({ map: shuffled(ALPHABET).join('') });
  }
}
