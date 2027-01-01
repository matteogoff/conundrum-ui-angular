import { TestBed } from '@angular/core/testing';
import { DOCS_URL } from '@conundrum/cipher-kit';
import { VigenereCatalog, VigenereSetting, VigenereState, VigenereVariant, withVariant } from './models/vigenere';
import { plugin } from './plugin';
import { sampleCatalog } from './testing/vigenere-samples';
import { VigenereConfiguratorComponent } from './vigenere-configurator.component';
import { VigenereMachineComponent } from './vigenere-machine.component';

const setting = plugin.newSetting(sampleCatalog);
const KRYPTOS = 'KRYPTOSABCDEFGHIJLMNQUVWXZ';
const variantOf = (id: string) => sampleCatalog.variants.find((variant) => variant.id === id) as VigenereVariant;

describe('Vigenère plug-in', () => {
  it('starts a new setting from the first variant and its example key', () => {
    expect(setting).toMatchObject({ type: 'Vigenere', name: '', variant: 'Vigenere', key: 'LEMON', bypassCharacters: ' ' });
  });

  it('writes the setting in one line', () => {
    expect(plugin.summarize(setting)).toBe('Vigenere · Key LEMON · Bypass ␣');
    expect(plugin.summarize({ ...setting, variant: 'VariantBeaufort', key: '', bypassCharacters: '' })).toBe(
      'Variant Beaufort · Key none · Bypass none',
    );
    expect(plugin.summarize({ ...setting, variant: 'QuagmireIII', key: 'PALIMPSEST', alphabet: KRYPTOS })).toBe(
      `Quagmire III · Key PALIMPSEST · Alphabet ${KRYPTOS} · Bypass ␣`,
    );
    expect(plugin.summarize({ ...setting, alphabet: null })).toBe('Vigenere · Key LEMON · Bypass ␣');
  });

  it('gives a setting an alphabet only while its variant has one', () => {
    expect(setting.alphabet).toBeUndefined();

    const mixed = withVariant(setting, variantOf('QuagmireIII'));
    expect(mixed).toEqual({ variant: 'QuagmireIII', key: 'LEMON', alphabet: KRYPTOS });
    expect(withVariant({ ...mixed, alphabet: 'ZYXWVUTSRQPONMLKJIHGFEDCBA' }, variantOf('QuagmireIII')).alphabet).toBe(
      'ZYXWVUTSRQPONMLKJIHGFEDCBA',
    );
    expect(withVariant(mixed, variantOf('Porta'))).toEqual({ variant: 'Porta', key: 'LEMON', alphabet: undefined });
  });

  it('starts from the example key where the variant can’t take the one there is, or there is none', () => {
    expect(withVariant({ key: 'LEMON' }, variantOf('Gronsfeld')).key).toBe('31415');
    expect(withVariant({ key: '' }, variantOf('Porta')).key).toBe('PORTA');
  });

  it('always sends a direction: the state’s, unless the caller overrides it', () => {
    const state = plugin.startState(setting, sampleCatalog);
    expect(state).toEqual({ upcomingKey: 'LEMON', direction: 'encrypt' });

    expect(plugin.keysRequest(setting, state, 'HI')).toEqual({ setting, upcomingKey: 'LEMON', direction: 'encrypt', input: 'HI' });
    expect(plugin.keysRequest(setting, state, 'HI', { direction: 'decrypt' })).toMatchObject({ direction: 'decrypt' });
  });

  it('reads the steps of an answer, carrying the direction on', () => {
    const response = { steps: [{ input: 'A', output: 'L', upcomingKey: 'EMONL' }], upcomingKey: 'EMONL' };

    expect(plugin.readKeys(response, { upcomingKey: 'LEMON', direction: 'decrypt' })).toEqual([
      { input: 'A', output: 'L', state: { upcomingKey: 'EMONL', direction: 'decrypt' } },
    ]);
  });
});

describe('VigenereConfiguratorComponent', () => {
  async function open(catalog: VigenereCatalog = sampleCatalog) {
    const fixture = TestBed.createComponent(VigenereConfiguratorComponent);
    let current = setting;
    const set = (changed: VigenereSetting) => {
      current = changed;
      fixture.componentRef.setInput('setting', changed);
      fixture.detectChanges();
    };
    fixture.componentRef.setInput('catalog', catalog);
    fixture.componentInstance.settingChange.subscribe(set);
    set(setting);
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const key = element.querySelector('input') as HTMLInputElement;
    const choose = async (name: string) => {
      const select = element.querySelector('select') as HTMLSelectElement;
      select.selectedIndex = [...select.options].findIndex((option) => option.text === name);
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    const type = async (text: string) => {
      key.value = text;
      key.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    return { element, key, choose, type, current: () => current };
  }

  it('says what the cipher is, with a link to its page on the docs site', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: DOCS_URL, useValue: 'https://docs.example/' }] });
    const { element } = await open();

    expect(element.querySelector('cipher-about h3')?.textContent).toBe('About the Vigenère cipher');
    expect(element.querySelector('cipher-about p')?.textContent).toContain(sampleCatalog.about?.description);
    expect(element.querySelector('cipher-about a')?.getAttribute('href')).toBe('https://docs.example/ciphers/vigenere.html');
    expect(element.firstElementChild?.localName).toBe('cipher-about');
  });

  it('has no About panel for a catalog cached before it had the text', async () => {
    const { variants, maxKeyLength } = sampleCatalog;
    const { element, key } = await open({ variants, maxKeyLength });

    expect(element.querySelector('cipher-about')).toBeNull();
    expect(key.value).toBe('LEMON');
  });

  it('has the variant and the key, and leaves the bypass characters to the Settings page', async () => {
    const { element } = await open();

    expect([...element.querySelectorAll('label')].map((label) => label.textContent?.trim().split(/\s/)[0])).toEqual(['Variant', 'Key']);
    expect(element.querySelectorAll('input')).toHaveLength(1);
    expect(element.querySelector('details')).toBeNull();
    expect(element.querySelector('p.mono')?.textContent).toBe('Vigenere · Key LEMON · Bypass ␣');
  });

  it('lists the variants and says what each one does', async () => {
    const { element, choose } = await open();
    expect([...element.querySelectorAll('option')].map((option) => option.text)).toEqual([
      'Vigenère',
      'Gronsfeld',
      'Beaufort',
      'Variant Beaufort',
      'Autokey',
      'Porta',
      'Quagmire III',
    ]);

    await choose('Autokey');

    expect(element.textContent).toContain('the message itself is the key');
  });

  it('keeps the key for a variant that takes it, and starts from an example for one that does not', async () => {
    const { element, choose, type, current } = await open();
    await type('apple');

    await choose('Beaufort');
    expect(current()).toMatchObject({ variant: 'Beaufort', key: 'APPLE' });

    await choose('Gronsfeld');
    expect(current()).toMatchObject({ variant: 'Gronsfeld', key: '31415' });
    expect(element.textContent).toContain('0 to 9');
  });

  it('has an alphabet and a keyword for a variant with a mixed alphabet, and for no other', async () => {
    const { element, choose, current } = await open();
    const labels = () => [...element.querySelectorAll('label')].map((label) => label.textContent?.trim().split(/\s/)[0]);

    await choose('Quagmire III');

    expect(labels()).toEqual(['Variant', 'Key', 'Alphabet', 'Keyword']);
    expect(current()).toMatchObject({ variant: 'QuagmireIII', key: 'LEMON', alphabet: KRYPTOS });
    expect(element.querySelectorAll('input')[1].value).toBe(KRYPTOS);
    expect(element.querySelector('p.mono')?.textContent).toContain(`Alphabet ${KRYPTOS}`);

    await choose('Porta');

    expect(labels()).toEqual(['Variant', 'Key']);
    expect(current().alphabet).toBeUndefined();
  });

  it('fills the alphabet from a keyword, and says which letters a typed one lacks', async () => {
    const { element, choose, current } = await open();
    await choose('Quagmire III');
    const [, alphabet, keyword] = element.querySelectorAll('input');
    const typeIn = async (input: HTMLInputElement, text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
      await new Promise((resolve) => setTimeout(resolve));
    };

    await typeIn(keyword, 'automobile');

    expect(current().alphabet).toBe('AUTOMBILECDFGHJKNPQRSVWXYZ');
    expect(alphabet.value).toBe('AUTOMBILECDFGHJKNPQRSVWXYZ');
    expect(keyword.value).toBe('automobile');
    expect(element.querySelector('.warning')).toBeNull();

    await typeIn(alphabet, 'automobile');

    expect(current().alphabet).toBe('AUTOMOBILE');
    expect(alphabet.value).toBe('automobile');
    expect(keyword.value).toBe('');
    expect(element.querySelector('.warning')?.textContent).toContain('The alphabet needs each letter once. Missing: CDFGHJKNPQRSVWXYZ');
  });

  it('upper-cases the key in the setting but not under the caret, and stops at the longest key', async () => {
    const { key, type, current } = await open();

    await type('lemon');

    expect(current().key).toBe('LEMON');
    expect(key.value).toBe('lemon');
    expect(key.maxLength).toBe(40);
  });

  it('says which characters the key cannot have', async () => {
    const { element, type } = await open();
    expect(element.querySelector('.warning')).toBeNull();

    await type('LE MON 11');

    expect(element.querySelector('.warning')?.textContent).toContain("This key can't have: ␣ 1");
    expect(element.querySelector('.warning')?.getAttribute('role')).toBe('alert');
  });
});

describe('VigenereMachineComponent', () => {
  function open(locked: boolean, key: VigenereSetting = setting) {
    const fixture = TestBed.createComponent(VigenereMachineComponent);
    const startState = plugin.startState(key, sampleCatalog);
    const state = { ...startState, upcomingKey: 'MONLE' };
    const inputs = { message: { key, startState, state }, catalog: sampleCatalog, locked };
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    const starts: VigenereState[] = [];
    fixture.componentInstance.setStart.subscribe((start) => starts.push(start));
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const decrypt = () => element.querySelector<HTMLButtonElement>('[aria-label="Direction"] button:last-child')?.click();
    return { fixture, element, starts, decrypt };
  }

  it('shows the key still to come, with the next letter marked', () => {
    const { element } = open(false);

    expect([...element.querySelectorAll('.strip span')].map((span) => span.textContent)).toEqual(['M', 'O', 'N', 'L', 'E']);
    expect(element.querySelector('.next')?.textContent).toBe('M');
    expect(element.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Upcoming key: M O N L E');
  });

  it('sets the direction before the first letter, and keeps it once locked', () => {
    const open1 = open(false);
    open1.decrypt();
    expect(open1.starts).toEqual([{ upcomingKey: 'LEMON', direction: 'decrypt' }]);

    const open2 = open(true);
    open2.decrypt();
    expect(open2.starts).toEqual([]);
  });

  it('has no direction for a variant that is the same both ways', () => {
    const { element } = open(false, { ...setting, variant: 'Beaufort' });

    expect(element.querySelector('[aria-label="Direction"]')).toBeNull();
    expect(element.textContent).toContain('Beaufort encrypts and decrypts the same way.');
  });

  it('shows the alphabet of a setting that has one', () => {
    expect(open(false).element.textContent).not.toContain('Alphabet');

    const { element } = open(false, { ...setting, variant: 'QuagmireIII', alphabet: KRYPTOS });

    expect(element.querySelector('.alphabet')?.textContent).toBe(KRYPTOS);
  });

  it('has no keys while a message is pasted', () => {
    const { fixture, element } = open(false);
    expect(element.querySelector('cipher-keyboard')).not.toBeNull();

    fixture.componentRef.setInput('typing', false);
    fixture.detectChanges();

    expect(element.querySelector('cipher-keyboard')).toBeNull();
  });
});
