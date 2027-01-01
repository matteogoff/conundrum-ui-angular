import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AboutComponent, CipherConfigurator, keptText, keywordAlphabet, missingLetters } from '@conundrum/cipher-kit';
import { VigenereCatalog, VigenereSetting, refusedCharacters, spell, summarize, withVariant } from './models/vigenere';

/**
 * Edits a Vigenère setting: the variant and the key, and the alphabet of a variant that has its own. The Settings page
 * has the bypass characters.
 */
@Component({
  selector: 'vigenere-configurator',
  imports: [AboutComponent, FormsModule],
  template: `
    @if (catalog().about; as about) {
      <cipher-about heading="About the Vigenère cipher" [about]="about" page="ciphers/vigenere.html" />
    }

    <label>
      Variant
      <select [ngModel]="setting().variant" (ngModelChange)="choose($event)">
        @for (option of catalog().variants; track option.id) {
          <option [ngValue]="option.id">{{ option.name }}</option>
        }
      </select>
      <small>{{ variant()?.description }}</small>
    </label>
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
    @if (refused(); as characters) {
      <p class="warning" role="alert">This key can't have: {{ characters }}</p>
    }
    @if (variant()?.exampleAlphabet) {
      <label>
        Alphabet
        <input
          class="alphabet"
          maxlength="26"
          autocomplete="off"
          spellcheck="false"
          [ngModel]="alphabetText()"
          (ngModelChange)="typeAlphabet($event)"
        />
        <small>The 26 letters in the order the cipher counts them. A key letter shifts by its place here.</small>
      </label>
      @if (missing(); as letters) {
        <p class="warning" role="alert">The alphabet needs each letter once. Missing: {{ letters }}</p>
      }
      <label>
        Keyword
        <input class="alphabet" autocomplete="off" spellcheck="false" [ngModel]="keyword()" (ngModelChange)="typeKeyword($event)" />
        <small>Fills in the alphabet: the keyword, then the rest of the letters.</small>
      </label>
    }

    <p class="mono">{{ summary() }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
    input, select { color: var(--text); }
    .mono, .key, .alphabet { font-family: var(--mono); }
    .key, .alphabet { text-transform: uppercase; letter-spacing: 0.18em; }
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
  protected readonly alphabetText = keptText(
    () => this.setting().alphabet ?? '',
    (text) => text.toUpperCase(),
  );
  /** What the user typed, for as long as the alphabet is the one it makes. */
  protected readonly keyword = linkedSignal<string, string>({
    source: () => this.setting().alphabet ?? '',
    computation: (alphabet, previous) => (previous && keywordAlphabet(previous.value) === alphabet ? previous.value : ''),
  });
  protected readonly missing = computed(() => missingLetters(this.setting().alphabet ?? ''));
  protected readonly summary = computed(() => summarize(this.setting()));

  protected change(change: Partial<VigenereSetting>): void {
    this.settingChange.emit({ ...this.setting(), ...change });
  }

  protected choose(id: string): void {
    const variant = this.catalog().variants.find((v) => v.id === id);
    if (variant) {
      this.change(withVariant(this.setting(), variant));
    }
  }

  protected typeAlphabet(text: string): void {
    this.alphabetText.set(text);
    this.change({ alphabet: text.toUpperCase() });
  }

  protected typeKeyword(text: string): void {
    this.keyword.set(text);
    this.change({ alphabet: keywordAlphabet(text) });
  }

  protected typeKey(text: string): void {
    this.keyText.set(text);
    this.change({ key: text.toUpperCase() });
  }
}
