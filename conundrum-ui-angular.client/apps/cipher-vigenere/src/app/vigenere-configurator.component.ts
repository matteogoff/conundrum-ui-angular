import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CipherConfigurator, keptText } from '@conundrum/cipher-kit';
import { VigenereCatalog, VigenereSetting, refusedCharacters, spell, summarize } from './models/vigenere';

/** Edits a Vigenère setting: the variant, the key and the bypass characters. */
@Component({
  selector: 'vigenere-configurator',
  imports: [FormsModule],
  template: `
    <label>
      Variant
      <select [ngModel]="setting().variant" (ngModelChange)="choose($event)">
        @for (option of catalog().variants; track option.id) {
          <option [ngValue]="option.id">{{ option.name }}</option>
        }
      </select>
      <small>{{ variant()?.description }}</small>
    </label>
    <div class="row">
      <label>
        Key
        <input
          class="key"
          autocomplete="off"
          spellcheck="false"
          [maxLength]="catalog().maxKeyLength"
          [ngModel]="keyText()"
          (ngModelChange)="typeKey($event)"
        />
        <small>{{ hint() }}</small>
      </label>
      <label>
        Bypass characters
        <input class="mono" autocomplete="off" spellcheck="false" [ngModel]="setting().bypassCharacters" (ngModelChange)="change({ bypassCharacters: $event })" />
        <small>These stay as they are, and don't use up the key.</small>
      </label>
    </div>
    @if (refused(); as characters) {
      <p class="warning">This key can't have: {{ characters }}</p>
    }

    <p class="mono">{{ summary() }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
    input, select { color: var(--text); }
    .mono, .key { font-family: var(--mono); }
    .key { text-transform: uppercase; letter-spacing: 0.18em; }
    .row { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 24px; }
    .row label { flex: 1 1 240px; }
    p { margin: 0; font-size: 12px; color: var(--amber); overflow-wrap: anywhere; }
    .warning { color: var(--err); }
  `,
})
export class VigenereConfiguratorComponent implements CipherConfigurator<VigenereSetting, VigenereCatalog> {
  readonly setting = input.required<VigenereSetting>();
  readonly catalog = input.required<VigenereCatalog>();
  readonly settingChange = output<VigenereSetting>();

  protected readonly keyText = keptText(
    () => this.setting().key,
    (text) => text.toUpperCase(),
  );
  protected readonly variant = computed(() => this.catalog().variants.find(({ id }) => id === this.setting().variant));
  protected readonly hint = computed(() => {
    const characters = this.variant()?.keyCharacters;
    return characters ? `Up to ${this.catalog().maxKeyLength} characters, ${characters[0]} to ${characters[characters.length - 1]}.` : '';
  });
  protected readonly refused = computed(() => {
    const variant = this.variant();
    return variant ? spell(refusedCharacters(this.setting().key, variant)) : '';
  });
  protected readonly summary = computed(() => summarize(this.setting()));

  protected change(change: Partial<VigenereSetting>): void {
    this.settingChange.emit({ ...this.setting(), ...change });
  }

  /** Keeps the key where the new variant takes it. A word can't be a Gronsfeld's number, so that starts from an example. */
  protected choose(id: string): void {
    const variant = this.catalog().variants.find((v) => v.id === id);
    if (variant) {
      const { key } = this.setting();
      this.change({ variant: id, key: refusedCharacters(key, variant).length ? variant.exampleKey : key });
    }
  }

  protected typeKey(text: string): void {
    this.keyText.set(text);
    this.change({ key: text.toUpperCase() });
  }
}
