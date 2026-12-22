import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ALPHABET,
  AboutComponent,
  CipherConfigurator,
  LetterWheelComponent,
  SectionComponent,
  keptText,
  shuffled,
} from '@conundrum/cipher-kit';
import { AlphabetStripComponent } from './components/alphabet-strip.component';
import { CaesarCatalog, CaesarPreset, CaesarSetting, stepOf, summarize } from './models/caesar';
import { mapLine, mapProblem, matchingPreset, missingLetters, shiftHint, stepLine } from './models/caesar-form';
import { keywordAlphabet } from './models/keyword-alphabet';

/**
 * Edits a Caesar setting. A ready-made cipher and the shift are always on show; the map and the step are in sections
 * that stay closed until they are wanted (D-10). The Settings page has the bypass characters.
 */
@Component({
  selector: 'caesar-configurator',
  imports: [AboutComponent, AlphabetStripComponent, FormsModule, LetterWheelComponent, SectionComponent],
  template: `
    @if (catalog().about; as about) {
      <cipher-about heading="About the Caesar cipher" [about]="about" page="ciphers/caesar.html" />
    }

    <div class="start">
      <h3>Start from</h3>
      <div class="buttons" role="group" aria-label="Start from">
        @for (preset of catalog().presets; track preset.name) {
          <button type="button" [attr.aria-pressed]="preset === chosen()" (click)="apply(preset)">{{ preset.name }}</button>
        }
      </div>
      <p class="hint chosen">
        @if (chosen(); as preset) {
          <b>{{ preset.name }}.</b> {{ preset.description }}
        } @else {
          Your own cipher.
        }
      </p>
    </div>

    <div class="shift">
      <cipher-letter-wheel
        label="Shift"
        caption="Shift"
        [value]="setting().startingPosition"
        (valueChange)="change({ startingPosition: $event })"
      />
      <p class="hint">{{ shift() }}</p>
    </div>

    <caesar-alphabet-strip [map]="setting().map" [current]="setting().startingPosition" [step]="step()" />

    <cipher-section heading="Mixed alphabet" [summary]="mapSection().text" [changed]="mapSection().changed" [problem]="problem()">
      <label>
        Map
        <input class="map" maxlength="26" autocomplete="off" spellcheck="false" [ngModel]="mapText()" (ngModelChange)="typeMap($event)" />
      </label>
      @if (missing(); as letters) {
        <p class="warning" role="alert">The map needs each letter once. Missing: {{ letters }}</p>
      }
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
      <div class="buttons">
        <button type="button" (click)="shuffle()">Random map</button>
      </div>
    </cipher-section>

    <cipher-section heading="Moving shift" [summary]="stepSection().text" [changed]="stepSection().changed">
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
    </cipher-section>

    <p class="mono">{{ summary() }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    h3 { margin: 0; font-size: 13px; }
    label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
    input, select { color: var(--text); }
    .mono, .map { font-family: var(--mono); }
    .map { text-transform: uppercase; letter-spacing: 0.18em; }
    .start { display: flex; flex-direction: column; gap: 8px; }
    .buttons { display: flex; flex-wrap: wrap; gap: 8px; }
    button[aria-pressed='true'] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); }
    .shift { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
    .shift .hint { flex: 1 1 160px; }
    .row { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; }
    .row label { flex: 1 1 240px; }
    p { margin: 0; font-size: 12px; color: var(--amber); overflow-wrap: anywhere; }
    .hint { color: var(--muted); }
    .hint b { color: var(--text); }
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
  /** The ready-made cipher the setting is, if it still is one. */
  protected readonly chosen = computed(() => matchingPreset(this.setting(), this.catalog().presets));
  protected readonly shift = computed(() => shiftHint(this.setting().startingPosition));
  /** The multiplier, if the setting is an affine cipher: those have an alphabet that stands still. */
  protected readonly multiplier = computed(() =>
    this.step() === 0 ? (this.catalog().multipliers?.find(({ map }) => map === this.setting().map)?.multiplier ?? null) : null,
  );
  protected readonly steps = [...ALPHABET].map((_, i) => i);
  protected readonly missing = computed(() => missingLetters(this.setting().map));
  /** Opens the Mixed alphabet section, so that a map that can't be saved is never out of sight. */
  protected readonly problem = computed(() => mapProblem(this.setting().map));
  protected readonly mapSection = computed(() => mapLine(this.setting().map));
  protected readonly stepSection = computed(() => stepLine(this.step()));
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
