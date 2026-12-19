import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CipherMachineMessage } from '@conundrum/cipher-kit';
import { PlugboardComponent } from './components/plugboard.component';
import { SignalPathComponent } from './components/signal-path.component';
import { EnigmaConfiguratorComponent } from './enigma-configurator.component';
import { EnigmaMachineComponent } from './enigma-machine.component';
import { EnigmaKeyStep, EnigmaState } from './models/enigma-keys';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { plugin } from './plugin';
import { sampleCatalog, sampleStep } from './testing/enigma-samples';

const setting = plugin.newSetting(sampleCatalog);
const settable: EnigmaMachineSetting = { ...setting, model: 'K', reflector: { name: 'K', startingPosition: 'M' } };

function render<T>(component: Type<T>, inputs: Record<string, unknown>) {
  const fixture = TestBed.createComponent(component);
  const set = (changes: Record<string, unknown>) => {
    Object.entries(changes).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
  };
  set(inputs);
  const element: HTMLElement = fixture.nativeElement;
  const find = <E extends Element = HTMLElement>(selector: string) => {
    const found = element.querySelector<E>(selector);
    if (!found) {
      throw new Error(`No ${selector}`);
    }
    return found;
  };
  return { fixture, component: fixture.componentInstance, element, find, set };
}

describe('Enigma plug-in', () => {
  it('writes the key sheet in one line', () => {
    const keySheet = plugin.summarize({
      ...setting,
      rotors: setting.rotors.map((r, i) => ({ ...r, ringSetting: i, startingPosition: 'QEV'[i] })),
      plugboard: ['AB', 'CD'],
      uhr: { position: 4 },
    });

    expect(keySheet).toBe('Enigma I · UKW B · Walzen I II III · Ringe 01 02 03 · Grund QEV · Stecker AB CD · Uhr 04');
  });

  it('asks for keys on its own copy of the setting, from the given state', () => {
    expect(plugin.keysRequest(setting, { positions: 'ADU' }, 'AB')).toEqual({ setting, positions: 'ADU', input: 'AB' });
    expect(plugin.keysRequest(settable, { positions: 'ADU', reflectorPosition: 'M' }, 'A')).toMatchObject({ reflectorPosition: 'M' });
  });

  it('reads the steps of an answer', () => {
    const [step] = plugin.readKeys({ steps: [sampleStep], positions: 'AAB', reflectorPosition: null }, { positions: 'AAA' });

    expect(step).toEqual({ input: 'A', output: 'B', state: { positions: 'AAB', reflectorPosition: undefined }, trace: sampleStep });
  });
});

describe('EnigmaConfiguratorComponent', () => {
  async function open(initial: EnigmaMachineSetting) {
    const view = render(EnigmaConfiguratorComponent, { setting: initial, catalog: sampleCatalog });
    let current = initial;
    // As the page does: take every change and hand it back.
    view.component.settingChange.subscribe((changed) => view.set({ setting: (current = changed) }));
    await view.fixture.whenStable();
    const type = async (label: string, text: string) => {
      const field = [...view.element.querySelectorAll('label')].find((l) => l.textContent?.includes(label))?.querySelector('input');
      if (!field) {
        throw new Error(`No "${label}" field`);
      }
      field.value = text;
      field.dispatchEvent(new Event('input'));
      await view.fixture.whenStable();
      return field;
    };
    const wheel = (label: string, key: string) =>
      view.find(`[aria-label="${label}"]`).dispatchEvent(new KeyboardEvent('keydown', { key }));
    return { ...view, type, wheel, current: () => current };
  }

  it('sets the start from the text field and shows it on the wheels', async () => {
    const { type, find, current } = await open(setting);

    const field = await type('Starting positions', 'qe');

    expect(current().rotors.map((r) => r.startingPosition)).toEqual(['Q', 'E', 'A']);
    expect(find('[aria-label="Middle rotor start"]').getAttribute('aria-valuetext')).toBe('E');
    expect(field.value).toBe('qe'); // not completed under the caret
  });

  it('sets the start and the ring from the wheels and shows them in the text', async () => {
    const { fixture, wheel, find, current } = await open(setting);

    wheel('Right rotor start', 'v');
    wheel('Left rotor ring', 'ArrowUp');
    await fixture.whenStable();

    expect(current().rotors[2]).toMatchObject({ startingPosition: 'V', position: null });
    expect(current().rotors[0].ringSetting).toBe(1);
    expect(find<HTMLInputElement>('input').value).toBe('AAV');
    expect(find('p').textContent).toContain('Ringe 02 01 01');
  });

  it('keeps the plugboard text and the board in step', async () => {
    const { fixture, type, element, find, current } = await open(setting);

    const field = await type('Plugboard pairs', 'ab, c');
    expect(current().plugboard).toEqual(['AB', 'C']);
    expect(element.querySelectorAll('button.plugged')).toHaveLength(2);

    find('[data-socket="A"]').click();
    await fixture.whenStable();
    expect(current().plugboard).toEqual(['C']);
    expect(field.value).toBe('C');
  });

  it('shows what the model has: a settable reflector, no plugboard', async () => {
    const { element, find } = await open(settable);

    expect(find('[aria-label="Reflector start"]').getAttribute('aria-valuetext')).toBe('M');
    expect(element.textContent).not.toContain('Plugboard pairs');
  });
});

describe('PlugboardComponent', () => {
  it('connects two sockets picked one after the other', () => {
    const { component, find, set } = render(PlugboardComponent, { pairs: ['AB'] });
    const changes: string[][] = [];
    component.pairsChange.subscribe((pairs) => changes.push(pairs));

    find('[data-socket="X"]').click();
    set({});
    expect(find('[data-socket="X"]').getAttribute('aria-pressed')).toBe('true');
    find('[data-socket="Y"]').click();

    expect(changes).toEqual([['AB', 'XY']]);
  });

  it('says what each socket is connected to', () => {
    const { find } = render(PlugboardComponent, { pairs: ['AB'] });

    expect(find('[data-socket="B"]').getAttribute('aria-label')).toBe('B, connected to A');
    expect(find('[data-socket="C"]').getAttribute('aria-label')).toBe('C, free');
  });
});

describe('EnigmaMachineComponent', () => {
  const message = (change: Partial<CipherMachineMessage<EnigmaMachineSetting, EnigmaState>> = {}, key = setting) => {
    const startState = plugin.startState(key, sampleCatalog);
    return { key, startState, state: startState, ...change };
  };
  const answered = (step: Partial<EnigmaKeyStep> = {}) => {
    const [lastStep] = plugin.readKeys({ steps: [{ ...sampleStep, ...step }] }, { positions: 'AAA' });
    return message({ state: lastStep.state, lastStep });
  };
  const open = (inputs: Record<string, unknown> = {}) =>
    render(EnigmaMachineComponent, { message: message(), catalog: sampleCatalog, locked: false, ...inputs });

  it('lights the lamp once the held key is answered, until it is released', () => {
    const { component, element, set } = open();
    const pressed: string[] = [];
    component.press.subscribe((key) => pressed.push(key));
    const lit = () => element.querySelector('.lit')?.textContent;

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }));
    set({});
    expect(pressed).toEqual(['A']);
    expect(lit()).toBeUndefined();

    set({ message: answered() });
    expect(lit()).toBe('B');

    document.dispatchEvent(new KeyboardEvent('keyup', { key: 'a' }));
    set({});
    expect(lit()).toBeUndefined();
  });

  it('turns a wheel before the first letter, not after', () => {
    const { component, find, set } = open();
    const starts: EnigmaState[] = [];
    component.setStart.subscribe((state) => starts.push(state));
    const turn = () => find('[aria-label="Middle rotor position"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'q' }));

    turn();
    set({ message: answered(), locked: true });
    turn();

    expect(starts).toEqual([{ positions: 'AQA' }]);
    expect(find('[aria-label="Right rotor position"]').getAttribute('aria-valuetext')).toBe('B');
  });

  it('has a reflector window on a model that can set it', () => {
    const { component, find } = open({ message: message({}, settable) });
    const starts: EnigmaState[] = [];
    component.setStart.subscribe((state) => starts.push(state));

    find('[aria-label="Reflector position"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));

    expect(starts).toEqual([{ positions: 'AAA', reflectorPosition: 'N' }]);
  });

  it('points out a turnover and a double step, but not an ordinary step', () => {
    const { find, set } = open({ message: answered() });
    const event = () => find('[aria-live]').textContent?.trim();
    expect(event()).toBe('');

    set({ message: answered({ steppedRotors: [1, 2] }) });
    expect(event()).toBe('Turnover: II moved on.');

    set({ message: answered({ steppedRotors: [0, 1, 2], doubleStep: true }) });
    expect(event()).toBe('Double step: I and II moved together.');
  });
});

describe('SignalPathComponent', () => {
  it('lists every stage from the key to the lamp', () => {
    const { element } = render(SignalPathComponent, { step: sampleStep });

    const stages = [...element.querySelectorAll('li')].map((li) => li.textContent?.trim());
    expect(stages[0]).toBe('KeyA');
    expect(stages).toContain('UKW BS');
    expect(stages[stages.length - 1]).toBe('LampB');
    expect(element.querySelector('svg')?.getAttribute('aria-label')).toBe('A became B');
  });

  it('asks for a key when there is nothing to trace, as after a bypass character', () => {
    const { element, set } = render(SignalPathComponent, {});
    expect(element.textContent).toContain('Press a key');

    set({ step: { ...sampleStep, input: ' ', output: ' ', path: [] } });
    expect(element.querySelector('svg')).toBeNull();
  });
});
