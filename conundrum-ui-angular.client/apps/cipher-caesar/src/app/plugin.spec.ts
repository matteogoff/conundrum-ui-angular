import { TestBed } from '@angular/core/testing';
import { CaesarConfiguratorComponent } from './caesar-configurator.component';
import { CaesarMachineComponent } from './caesar-machine.component';
import { CaesarSetting, CaesarState, stepOf } from './models/caesar';
import { keywordAlphabet } from './models/keyword-alphabet';
import { plugin } from './plugin';
import { sampleCatalog } from './testing/caesar-samples';

const setting = plugin.newSetting(sampleCatalog);
const PLAIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

describe('Caesar plug-in', () => {
  it('starts a new setting from the first preset', () => {
    expect(setting).toMatchObject({ type: 'Caesar', name: '', map: PLAIN, startingPosition: 'D', step: 0, bypassCharacters: ' ' });
  });

  it('moves on by one where there is no step: in an old message, or a catalog cached before the update', () => {
    expect(stepOf({})).toBe(1);
    const [preset] = sampleCatalog.presets;
    expect(plugin.newSetting({ presets: [{ ...preset, step: undefined }] })).toMatchObject({ step: 1 });
    expect(plugin.summarize({ ...setting, step: undefined })).toContain('Step 1');
  });

  it('makes an alphabet from a keyword', () => {
    expect(keywordAlphabet('Kryptos')).toBe('KRYPTOSABCDEFGHIJLMNQUVWXZ');
    expect(keywordAlphabet('hello, world')).toBe('HELOWRDABCFGIJKMNPQSTUVXYZ');
    expect(keywordAlphabet('')).toBe(PLAIN);
  });

  it('writes the setting in one line', () => {
    expect(plugin.summarize({ ...setting, startingPosition: 'Z', bypassCharacters: ' -' })).toBe(
      `Map ${PLAIN} · Start Z · Step 0 · Bypass ␣ -`,
    );
    expect(plugin.summarize({ ...setting, bypassCharacters: '' })).toContain('Bypass none');
  });

  it('always sends a direction: the state’s, unless the caller overrides it', () => {
    const state = plugin.startState(setting, sampleCatalog);
    expect(state).toEqual({ position: 'D', direction: 'encrypt' });

    expect(plugin.keysRequest(setting, state, 'HI')).toEqual({ setting, position: 'D', direction: 'encrypt', input: 'HI' });
    expect(plugin.keysRequest(setting, state, 'HI', { direction: 'decrypt' })).toMatchObject({ direction: 'decrypt' });
  });

  it('reads the steps of an answer, carrying the direction on', () => {
    const response = { steps: [{ input: 'H', output: 'I', position: 'B' }], position: 'B' };

    expect(plugin.readKeys(response, { position: 'A', direction: 'decrypt' })).toEqual([
      { input: 'H', output: 'I', state: { position: 'B', direction: 'decrypt' } },
    ]);
  });
});

describe('CaesarConfiguratorComponent', () => {
  function open() {
    const fixture = TestBed.createComponent(CaesarConfiguratorComponent);
    let current = setting;
    const set = (changed: CaesarSetting) => {
      current = changed;
      fixture.componentRef.setInput('setting', changed);
      fixture.detectChanges();
    };
    fixture.componentRef.setInput('catalog', sampleCatalog);
    fixture.componentInstance.settingChange.subscribe(set);
    set(setting);
    const element: HTMLElement = fixture.nativeElement;
    const button = (name: string) => [...element.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
    const field = (name: string) =>
      [...element.querySelectorAll('label')].find((l) => l.textContent?.trim().startsWith(name))?.querySelector('input, select');
    return { fixture, element, button, field, current: () => current };
  }

  it('applies a preset', () => {
    const { button, current } = open();

    button('Trithemius')?.click();

    expect(current()).toMatchObject({ map: PLAIN, startingPosition: 'Z', step: 1 });
  });

  it('fills in the map from a keyword, and forgets the keyword once the map is another', async () => {
    const { fixture, button, field, current } = open();
    await fixture.whenStable();
    const keyword = field('Keyword') as HTMLInputElement;

    keyword.value = 'Kryptos!';
    keyword.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(current()).toMatchObject({ map: 'KRYPTOSABCDEFGHIJLMNQUVWXZ', startingPosition: 'D', step: 0 });
    expect(keyword.value).toBe('Kryptos!');

    button('Trithemius')?.click();
    await fixture.whenStable();
    expect(keyword.value).toBe('');
  });

  it('takes the map of a multiplier, with the alphabet standing still', async () => {
    const { fixture, button, field, current } = open();
    button('Trithemius')?.click();
    const multiplier = field('Multiplier') as HTMLSelectElement;

    multiplier.selectedIndex = [...multiplier.options].findIndex((option) => option.text === '5');
    multiplier.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(current()).toMatchObject({ map: 'AFKPUZEJOTYDINSXCHMRWBGLQV', step: 0 });
    expect([...multiplier.options].map((option) => option.text)).toEqual(['1', '5']);
  });

  it('shows a multiplier only while the alphabet stands still, so that 1 can be picked to stop it', async () => {
    const { fixture, button, field, current } = open();
    button('Trithemius')?.click();
    await fixture.whenStable();
    const multiplier = field('Multiplier') as HTMLSelectElement;
    expect(multiplier.selectedOptions[0].text).toBe('None');

    multiplier.selectedIndex = [...multiplier.options].findIndex((option) => option.text === '1');
    multiplier.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(current()).toMatchObject({ map: PLAIN, step: 0 });
    expect(multiplier.selectedOptions[0].text).toBe('1');
  });

  it('changes the step, and says what it does', async () => {
    const { fixture, element, field, current } = open();
    expect(element.textContent).toContain('The alphabet stays at the start');
    const step = field('Step') as HTMLSelectElement;

    step.selectedIndex = 3;
    step.dispatchEvent(new Event('change'));
    await fixture.whenStable();

    expect(current().step).toBe(3);
    expect(element.textContent).toContain('How far the alphabet moves on');
  });

  it('works with a catalog that has no multipliers', () => {
    const { fixture, field } = open();
    fixture.componentRef.setInput('catalog', { presets: sampleCatalog.presets });
    fixture.detectChanges();
    expect(field('Multiplier')).toBeUndefined();
  });

  it('shuffles the map into another arrangement of the same letters', () => {
    const { button, current } = open();

    button('Random map')?.click();

    expect(current().map).not.toBe(PLAIN);
    expect([...current().map].sort().join('')).toBe(PLAIN);
  });

  it('says which letters a typed map is missing, without changing the text', async () => {
    const { fixture, element, current } = open();
    await fixture.whenStable();
    const field = element.querySelector('input') as HTMLInputElement;

    field.value = 'bbcdefghijklmnopqrstuvwxyz';
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    expect(current().map).toBe('BBCDEFGHIJKLMNOPQRSTUVWXYZ');
    expect(element.querySelector('.warning')?.textContent).toContain('Missing: A');
    expect(element.querySelectorAll('.wrong')).toHaveLength(2);
    expect(field.value).toBe('bbcdefghijklmnopqrstuvwxyz');
  });
});

describe('CaesarMachineComponent', () => {
  function open(locked: boolean, key: CaesarSetting = setting) {
    const fixture = TestBed.createComponent(CaesarMachineComponent);
    const startState = plugin.startState(key, sampleCatalog);
    const inputs = { message: { key, startState, state: startState }, catalog: sampleCatalog, locked };
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    const starts: CaesarState[] = [];
    fixture.componentInstance.setStart.subscribe((state) => starts.push(state));
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const change = () => {
      element.querySelector<HTMLButtonElement>('[aria-label="Direction"] button:last-child')?.click();
      element.querySelector('[aria-label="Position"]')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'z' }));
    };
    return { fixture, element, starts, change };
  }

  it('sets the direction and the position before the first letter', () => {
    const { starts, change } = open(false);

    change();

    expect(starts).toEqual([
      { position: 'D', direction: 'decrypt' },
      { position: 'Z', direction: 'encrypt' },
    ]);
  });

  it('keeps both once locked', () => {
    const { starts, change } = open(true);
    change();
    expect(starts).toEqual([]);
  });

  it('has no keys while a message is pasted', () => {
    const { fixture, element } = open(false);
    expect(element.querySelector('cipher-keyboard')).not.toBeNull();

    fixture.componentRef.setInput('typing', false);
    fixture.detectChanges();

    expect(element.querySelector('cipher-keyboard')).toBeNull();
    expect(element.querySelector('[aria-label="Direction"]')).not.toBeNull();
  });

  it('points out the position on the strip', () => {
    const { element } = open(false);

    expect(element.querySelector('.current small')?.textContent).toBe('D');
    expect(element.textContent).toContain("Encrypting turns A into the marked pair's lower letter");
    expect(element.textContent).not.toContain('The mark moves on first');
  });

  it.each([1, 3, undefined])('says that the mark moves before the letter, with a step of %s', (step) => {
    expect(open(false, { ...setting, step }).element.textContent).toContain('The mark moves on first. Encrypting then turns A');
  });

  it.each([
    [0, 'The alphabet stays where it is.'],
    [1, 'The alphabet moves on by one before every letter.'],
    [undefined, 'The alphabet moves on by one before every letter.'],
    [3, 'The alphabet moves on by 3 before every letter.'],
  ])('says how the alphabet moves, with a step of %s', (step, text) => {
    expect(open(false, { ...setting, step }).element.textContent).toContain(text);
  });
});
