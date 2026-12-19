import { TestBed } from '@angular/core/testing';
import { CaesarConfiguratorComponent } from './caesar-configurator.component';
import { CaesarMachineComponent } from './caesar-machine.component';
import { CaesarSetting, CaesarState } from './models/caesar';
import { plugin } from './plugin';
import { sampleCatalog } from './testing/caesar-samples';

const setting = plugin.newSetting(sampleCatalog);
const PLAIN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

describe('Caesar plug-in', () => {
  it('starts a new setting from the first preset', () => {
    expect(setting).toMatchObject({ type: 'Caesar', name: '', map: PLAIN, startingPosition: 'A', bypassCharacters: ' ' });
  });

  it('writes the setting in one line', () => {
    expect(plugin.summarize({ ...setting, startingPosition: 'Z', bypassCharacters: ' -' })).toBe(
      `Progressive Caesar · Map ${PLAIN} · Start Z · Bypass ␣ -`,
    );
    expect(plugin.summarize({ ...setting, bypassCharacters: '' })).toContain('Bypass none');
  });

  it('always sends a direction: the state’s, unless the caller overrides it', () => {
    const state = plugin.startState(setting, sampleCatalog);
    expect(state).toEqual({ position: 'A', direction: 'encrypt' });

    expect(plugin.keysRequest(setting, state, 'HI')).toEqual({ setting, position: 'A', direction: 'encrypt', input: 'HI' });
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
    return { fixture, element, button, current: () => current };
  }

  it('applies a preset', () => {
    const { button, current } = open();

    button('Trithemius')?.click();

    expect(current()).toMatchObject({ map: PLAIN, startingPosition: 'Z' });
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
  function open(locked: boolean) {
    const fixture = TestBed.createComponent(CaesarMachineComponent);
    const startState = plugin.startState(setting, sampleCatalog);
    const inputs = { message: { key: setting, startState, state: startState }, catalog: sampleCatalog, locked };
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
      { position: 'A', direction: 'decrypt' },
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
    expect(open(false).element.querySelector('.current small')?.textContent).toBe('A');
  });
});
