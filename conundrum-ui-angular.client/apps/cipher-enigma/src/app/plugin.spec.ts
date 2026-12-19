import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CipherMachineMessage } from '@conundrum/cipher-kit';
import { PlugboardComponent } from './components/plugboard.component';
import { SignalPathComponent } from './components/signal-path.component';
import { EnigmaConfiguratorComponent } from './enigma-configurator.component';
import { EnigmaMachineComponent } from './enigma-machine.component';
import { EnigmaKeyStep, EnigmaState } from './models/enigma-keys';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { FIRST_UKW_D_PAIRS, withModel } from './models/machine-parts';
import { plugin } from './plugin';
import { sampleCatalog, sampleStep } from './testing/enigma-samples';

const setting = plugin.newSetting(sampleCatalog);
const settable: EnigmaMachineSetting = { ...setting, model: 'K', rotors: setting.rotors, reflector: { name: 'UKW', startingPosition: 'M', ringSetting: 0 } };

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
    const input = (label: string) => {
      const field = [...view.element.querySelectorAll('label')].find((l) => l.textContent?.includes(label))?.querySelector('input');
      if (!field) {
        throw new Error(`No "${label}" field`);
      }
      return field;
    };
    const type = async (label: string, text: string) => {
      const field = input(label);
      field.value = text;
      field.dispatchEvent(new Event('input'));
      await view.fixture.whenStable();
      return field;
    };
    const wheel = (label: string, key: string) =>
      view.find(`[aria-label="${label}"]`).dispatchEvent(new KeyboardEvent('keydown', { key }));
    const click = async (text: string, within = view.element) => {
      const button = [...within.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text));
      if (!button) {
        throw new Error(`No "${text}" button`);
      }
      button.click();
      await view.fixture.whenStable();
    };
    const slots = () => [...view.element.querySelectorAll('enigma-rotor-slot .name')].map((name) => name.textContent?.trim());
    return { ...view, input, type, wheel, click, slots, current: () => current };
  }

  it('sets the start from the text field and shows it on the wheels', async () => {
    const { type, find, current } = await open(setting);

    const field = await type('Starting positions', 'qe');

    expect(current().rotors.map((r) => r.startingPosition)).toEqual(['Q', 'E', 'A']);
    expect(find('[aria-label="Middle rotor start"]').getAttribute('aria-valuetext')).toBe('E');
    expect(field.value).toBe('qe'); // not completed under the caret
  });

  it('sets the start and the ring from the wheels and shows them in the text', async () => {
    const { fixture, wheel, find, input, current } = await open(setting);

    wheel('Right rotor start', 'v');
    wheel('Left rotor ring', 'ArrowUp');
    await fixture.whenStable();

    expect(current().rotors[2]).toMatchObject({ startingPosition: 'V', position: null });
    expect(current().rotors[0].ringSetting).toBe(1);
    expect(input('Starting positions').value).toBe('AAV');
    expect(find('.key-sheet').textContent).toContain('Ringe 02 01 01');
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

  it('fits the wheels to another model', async () => {
    const { click, slots, find, input, current } = await open(setting);

    await click('Enigma M4');

    expect(current().model).toBe('M4');
    expect(slots()).toEqual(['B-thin', 'Beta', 'I', 'II', 'III']);
    expect(input('Starting positions').value).toBe('AAAA');
    expect(find('[data-model="M4"]').getAttribute('aria-pressed')).toBe('true');
    expect(find('[aria-label="About this model"]').textContent).toContain('Greek wheel');
  });

  it('fills the slots from the box, from left to right or where one was picked', async () => {
    const { click, slots, find, fixture } = await open(setting);
    const box = find('[aria-label="Rotor box"]');

    await click('IV', box);
    await click('V', box);
    expect(slots()).toEqual(['B', 'IV', 'V', 'III']);

    find('[aria-label^="Left rotor: IV"]').click();
    await fixture.whenStable();
    await click('III', box);
    expect(slots()).toEqual(['B', 'III', 'V', 'IV']); // they changed places
  });

  it('wires the UKW-D, which takes up the place of the Greek wheel', async () => {
    const { click, slots, type, find, current } = await open(withModel(setting, sampleCatalog.models[1]));

    await click('D', find('[aria-label="Reflector"]'));

    expect(slots()).toEqual(['D', 'I', 'II', 'III']);
    expect(current().reflector.pairs).toEqual(FIRST_UKW_D_PAIRS);
    expect(find('[aria-label="UKW-D"]').querySelectorAll('[data-socket]')).toHaveLength(24); // J and Y have none

    await type('UKW-D pairs', 'ab cd');
    expect(current().reflector).toEqual({ name: 'D', pairs: ['AB', 'CD'] });
  });

  it('plugs in cables at random, and takes them all out', async () => {
    const { click, current } = await open(setting);

    await click('Random 10');
    expect(new Set(current().plugboard.join('')).size).toBe(20);

    await click('Clear');
    expect(current().plugboard).toEqual([]);
  });

  it('sets the Uhr by its position or its code, and asks for ten cables', async () => {
    const { element, find, input, type, click, fixture, current } = await open(setting);

    input('Uhr attached').click();
    await fixture.whenStable();
    expect(current().uhr).toEqual({ position: 0 });
    expect(element.textContent).toContain('needs exactly 10 cables');

    await click('Random 10');
    expect(element.textContent).not.toContain('needs exactly');
    expect(find('[data-socket="' + current().plugboard[2][1] + '"] b').textContent).toBe('3b');

    const code = await type('Uhr code', 'kihg');
    expect(current().uhr).toEqual({ position: 12 });
    expect(input('Uhr position').value).toBe('12');
    expect(code.value).toBe('kihg');

    await type('Uhr position', '40');
    expect(current().uhr).toEqual({ position: 12 }); // the dial ends at 39

    input('Uhr attached').click();
    await fixture.whenStable();
    expect(current().uhr).toBeNull();
  });

  it('shows the rings as numbers when asked', async () => {
    const { click, find, fixture } = await open(setting);
    const ring = () => find('[aria-label="Left rotor ring"]').getAttribute('aria-valuetext');
    expect(ring()).toBe('A');

    await click('01–26');
    fixture.detectChanges();

    expect(ring()).toBe('01');
  });

  it('lets a custom machine keep its wheels', async () => {
    const { element, slots, type, current } = await open({ ...setting, model: 'Custom' });

    expect(slots()).toEqual(['B', 'I', 'II', 'III']);
    expect(element.querySelector('[aria-label="Rotor box"]')).toBeNull();
    await type('Starting positions', 'XYZ');
    expect(current().rotors.map((r) => r.startingPosition)).toEqual(['X', 'Y', 'Z']);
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
