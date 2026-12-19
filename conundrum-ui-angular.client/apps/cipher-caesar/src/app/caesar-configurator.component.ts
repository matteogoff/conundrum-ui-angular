import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ALPHABET, CipherConfigurator, LetterWheelComponent, keptText } from '@conundrum/cipher-kit';
import { AlphabetStripComponent } from './components/alphabet-strip.component';
import { CaesarCatalog, CaesarSetting, summarize } from './models/caesar';

/** Edits a Caesar setting: the map, the starting position and the bypass characters. */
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
        <button type="button" [title]="preset.description" (click)="change({ map: preset.map, startingPosition: preset.startingPosition })">
          {{ preset.name }}
        </button>
      }
      <button type="button" (click)="shuffle()">Random map</button>
    </div>
    <caesar-alphabet-strip [map]="setting().map" />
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
    input { color: var(--text); }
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
  protected readonly missing = computed(() => [...ALPHABET].filter((letter) => !this.setting().map.includes(letter)).join(''));
  protected readonly summary = computed(() => summarize(this.setting()));

  protected change(change: Partial<CaesarSetting>): void {
    this.settingChange.emit({ ...this.setting(), ...change });
  }

  protected typeMap(text: string): void {
    this.mapText.set(text);
    this.change({ map: text.toUpperCase() });
  }

  /** Fisher-Yates. The letters go into a key, so they're drawn from the browser's secure random numbers. */
  protected shuffle(): void {
    const letters = [...ALPHABET];
    const random = crypto.getRandomValues(new Uint32Array(letters.length));
    for (let i = letters.length - 1; i > 0; i--) {
      const j = random[i] % (i + 1);
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    this.change({ map: letters.join('') });
  }
}
