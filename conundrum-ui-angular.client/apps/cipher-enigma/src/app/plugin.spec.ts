import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CipherGateway, CipherMachineMessage } from '@conundrum/cipher-kit';
import { of, throwError } from 'rxjs';
import { PlugboardComponent } from './components/plugboard.component';
import { SignalPathComponent } from './components/signal-path.component';
import { EnigmaConfiguratorComponent } from './enigma-configurator.component';
import { EnigmaMachineComponent } from './enigma-machine.component';
import { EnigmaCatalog } from './models/enigma-catalog';
import { EnigmaKeyStep, EnigmaState } from './models/enigma-keys';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { FIRST_UKW_D_PAIRS, withModel } from './models/machine-parts';
import { MessageKeyProcedure } from './models/message-key';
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

describe('the counter', () => {
  const odometer = { ...sampleCatalog, models: sampleCatalog.models.map((m) => ({ ...m, stepping: 'CogWheel' as const })) };

  it('counts every letter on a machine that has one, but no bypass characters', () => {
    const start = plugin.startState(setting, odometer);
    expect(start).toEqual({ positions: 'AAA', count: 0 });

    const steps = [sampleStep, { ...sampleStep, input: ' ', output: ' ', path: [] }, sampleStep];
    expect(plugin.readKeys({ steps }, start).map((step) => step.state.count)).toEqual([1, 1, 2]);
  });

  it('is not something the server hears about', () => {
    expect(plugin.keysRequest(setting, { positions: 'AAA', count: 3 }, 'A')).toEqual({ setting, positions: 'AAA', input: 'A' });
  });
});

describe('EnigmaConfiguratorComponent', () => {
  async function open(initial: EnigmaMachineSetting, catalog: EnigmaCatalog = sampleCatalog) {
    const view = render(EnigmaConfiguratorComponent, { setting: initial, catalog });
    let current = initial;
    // As the page does: take every change and hand it back.
    view.component.settingChange.subscribe((changed) => view.set({ setting: (current = changed) }));
    await view.fixture.whenStable();
    /** A text field, by its label or, where a heading stands in for the label, by its name. */
    const input = (label: string) => {
      const field =
        view.element.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`) ??
        [...view.element.querySelectorAll('label')].find((l) => l.textContent?.includes(label))?.querySelector('input');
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
    const sections = () => [...view.element.querySelectorAll<HTMLElement>('cipher-section')];
    const headings = () => sections().map((s) => s.querySelector('summary b')?.textContent);
    /** A part of the form that starts closed, by its heading. */
    const section = (heading: string) => {
      const element = sections().find((s) => s.querySelector('summary b')?.textContent === heading);
      if (!element) {
        throw new Error(`No "${heading}" section`);
      }
      const line = () => element.querySelector('summary span');
      return {
        element,
        isOpen: () => !!element.querySelector('details')?.open,
        /** What it says beside its heading. */
        line: () => line()?.textContent,
        changed: () => !!line()?.classList.contains('changed'),
        problem: () => !!line()?.classList.contains('problem'),
      };
    };
    /** The rotors in the machine, left to right. */
    const slots = () => [...view.element.querySelectorAll('enigma-wheel-order enigma-rotor-slot .name')].map((name) => name.textContent?.trim());
    const reflector = () => view.find('enigma-rings-reflector enigma-rotor-slot .name').textContent?.trim();
    return { ...view, input, type, wheel, click, headings, section, slots, reflector, current: () => current };
  }

  it('says what the machine is, in the words of the catalog', async () => {
    const { find, element } = await open(setting);

    expect(find('cipher-about h3').textContent).toBe('About the Enigma machine');
    expect(find('cipher-about p').textContent).toContain('a letter never comes out as itself');
    expect(element.firstElementChild?.localName).toBe('cipher-about');
  });

  it('works with a catalog cached before it had the text: no About panel, and models with no note', async () => {
    const models = sampleCatalog.models.map((model) => ({ ...model, group: undefined, note: undefined }));
    const { element, find } = await open(setting, { ...sampleCatalog, about: undefined, models });

    expect(element.querySelector('cipher-about')).toBeNull();
    expect(find('[data-chosen-model="EnigmaI"]').textContent?.trim()).toBe('Enigma I');
    expect([...element.querySelectorAll('enigma-model-picker h4')].map((h) => h.textContent)).toEqual(['Other']);
  });

  it('shows the chosen model as a card, and keeps the others under "Change model"', async () => {
    const { find, element, section } = await open(setting);
    const change = section('Change model');

    expect(element.querySelectorAll('[data-chosen-model]')).toHaveLength(1);
    expect(find('[data-chosen-model="EnigmaI"]').textContent).toContain('Enigma I');
    expect(find('[data-chosen-model="EnigmaI"]').textContent).toContain('The Air Force added the UKW-D');
    expect(find('[aria-label="About this model"]').textContent).toContain('takes an Uhr');

    expect(change.isOpen()).toBe(false);
    expect(change.line()).toBe('3 models in 3 groups');
    expect(change.changed()).toBe(false);
    expect(change.element.querySelectorAll('[data-model]')).toHaveLength(3);
    expect(element.querySelectorAll('[data-model]')).toHaveLength(3); // nowhere else
  });

  it('takes the groups and the notes of the models from the catalog', async () => {
    const models = sampleCatalog.models.map((model, i) => ({ ...model, group: i ? 'Museum pieces' : 'On loan', note: `Shelf ${i + 1}.` }));
    const { find, section } = await open(setting, { ...sampleCatalog, models });
    const change = section('Change model');

    expect([...change.element.querySelectorAll('h4')].map((h) => h.textContent)).toEqual(['On loan', 'Museum pieces']);
    expect(find('[data-model="M4"] span').textContent).toBe('Shelf 2.');
    expect(find('[data-chosen-model] span').textContent).toBe('Shelf 1.');
    expect(change.line()).toBe('3 models in 2 groups');
  });

  it('has the sections of the model, all closed', async () => {
    const { headings, section } = await open(setting);

    expect(headings()).toEqual(['Change model', 'Plugboard board', 'Rings and reflector', 'Uhr and UKW-D']);
    expect(headings().map((heading) => section(heading as string).isOpen())).toEqual([false, false, false, false]);
  });

  it('has no text box for the start: the Start wheels set it', async () => {
    const { fixture, element, wheel, find, current } = await open(setting);
    expect(element.textContent).not.toContain('Starting positions');
    expect(element.querySelector('enigma-wheel-order input')).toBeNull();

    wheel('Middle rotor start', 'e');
    wheel('Right rotor start', 'v');
    await fixture.whenStable();

    expect(current().rotors.map((r) => r.startingPosition)).toEqual(['A', 'E', 'V']);
    expect(current().rotors[2]).toMatchObject({ startingPosition: 'V', position: null });
    expect(find('[aria-label="Middle rotor start"]').getAttribute('aria-valuetext')).toBe('E');
    expect(find('.key-sheet').textContent).toContain('Grund AEV');
  });

  it('keeps the starts on show and the rings under "Rings and reflector", which says what they are', async () => {
    const { fixture, wheel, find, section, current } = await open(setting);
    const rings = section('Rings and reflector');
    expect(rings.line()).toBe('Rings 01 01 01 · Reflector B');
    expect(rings.changed()).toBe(false);
    expect(rings.element.querySelector('[aria-label="Left rotor ring"]')).not.toBeNull();
    expect(rings.element.querySelector('[aria-label="Left rotor start"]')).toBeNull();
    expect(find('enigma-wheel-order [aria-label="Left rotor start"]')).toBeTruthy();

    wheel('Left rotor ring', 'ArrowUp');
    await fixture.whenStable();

    expect(current().rotors[0].ringSetting).toBe(1);
    expect(find('.key-sheet').textContent).toContain('Ringe 02 01 01');
    expect(rings.line()).toBe('Rings 02 01 01 · Reflector B');
    expect(rings.changed()).toBe(true);
    expect(rings.isOpen()).toBe(false); // a change is not a problem
  });

  it('says so when the reflector is not the one a new setting gets', async () => {
    const { click, find, section, reflector, current } = await open(setting);
    const rings = section('Rings and reflector');

    await click('C', find('[aria-label="Reflector"]'));

    expect(current().reflector).toEqual({ name: 'C' });
    expect(reflector()).toBe('C');
    expect(rings.line()).toBe('Rings 01 01 01 · Reflector C');
    expect(rings.changed()).toBe(true);
  });

  it('keeps the plugboard text and the board in step, with the board under "Plugboard board"', async () => {
    const { fixture, type, find, section, current } = await open(setting);
    const board = section('Plugboard board');
    expect(board.line()).toBe('26 sockets to click');
    expect(board.changed()).toBe(false);
    expect(board.element.querySelectorAll('[data-socket]')).toHaveLength(26);

    const field = await type('Plugboard pairs', 'ab, c');
    expect(board.element.contains(field)).toBe(false); // the text stays on show
    expect(current().plugboard).toEqual(['AB', 'C']);
    expect(board.element.querySelectorAll('button.plugged')).toHaveLength(2);
    expect(board.line()).toBe('1 cable plugged');
    expect(board.changed()).toBe(true);

    find('[data-socket="A"]').click();
    await fixture.whenStable();
    expect(current().plugboard).toEqual(['C']);
    expect(field.value).toBe('C');
    expect(board.line()).toBe('26 sockets to click');
  });

  it('shows what the model has: a settable reflector, no plugboard', async () => {
    const { element, headings, section } = await open(settable);
    const rings = section('Rings and reflector');

    expect(rings.element.querySelector('[aria-label="Reflector start"]')?.getAttribute('aria-valuetext')).toBe('M');
    expect(rings.element.querySelector('[aria-label="Reflector ring"]')).not.toBeNull();
    expect(rings.line()).toBe('Rings 01 01 01 · Reflector UKW, ring 01, start M');
    expect(rings.changed()).toBe(true);
    expect(element.textContent).not.toContain('Plugboard pairs');
    expect(headings()).toEqual(['Change model', 'Rings and reflector']);
  });

  it('has no ring or start for a reflector that is fixed', async () => {
    const { element } = await open(setting);

    expect(element.querySelector('[aria-label="Reflector start"], [aria-label="Reflector ring"]')).toBeNull();
  });

  it('fits the wheels to another model', async () => {
    const { click, slots, reflector, find, section, current } = await open(setting);

    await click('Enigma M4', section('Change model').element);

    expect(current().model).toBe('M4');
    expect(slots()).toEqual(['Beta', 'I', 'II', 'III']);
    expect(reflector()).toBe('B-thin');
    expect(find('.key-sheet').textContent).toContain('Grund AAAA');
    expect(find('[data-model="M4"]').getAttribute('aria-pressed')).toBe('true');
    expect(find('[data-chosen-model="M4"]').textContent).toContain('U-boats, from 1942');
    expect(find('[aria-label="About this model"]').textContent).toContain('Greek wheel');
    expect(find('enigma-wheel-order [aria-label="Greek wheel"]')).toBeTruthy();
    expect(section('Rings and reflector').line()).toBe('Rings 01 01 01 01 · Reflector B-thin');
  });

  it('fills the slots from the box, from left to right or where one was picked', async () => {
    const { click, slots, find, fixture } = await open(setting);
    const box = find('[aria-label="Rotor box"]');

    await click('IV', box);
    await click('V', box);
    expect(slots()).toEqual(['IV', 'V', 'III']);

    find('[aria-label^="Left rotor: IV"]').click();
    await fixture.whenStable();
    await click('III', box);
    expect(slots()).toEqual(['III', 'V', 'IV']); // they changed places
  });

  it('takes a rotor that is dragged from the box and dropped on a slot', async () => {
    const { slots, find, element, fixture } = await open(setting);
    const carried = new Map<string, string>();
    const dataTransfer = {
      setData: (type: string, value: string) => carried.set(type, value),
      getData: (type: string) => carried.get(type) ?? '',
      get types() {
        return [...carried.keys()];
      },
    };
    const drag = (type: string, target: Element) =>
      target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer }));

    drag('dragstart', find('[aria-label="Rotor V"]'));
    const middle = element.querySelectorAll('enigma-wheel-order enigma-rotor-slot')[1];
    expect(drag('dragover', middle)).toBe(false); // it says it takes the drop
    drag('drop', middle);
    await fixture.whenStable();

    expect(slots()).toEqual(['I', 'V', 'III']);
  });

  it('wires the UKW-D under "Uhr and UKW-D", which opens itself while cables are missing', async () => {
    const { click, slots, reflector, type, find, section, current } = await open(withModel(setting, sampleCatalog.models[1]));

    await click('D', find('[aria-label="Reflector"]'));

    expect(slots()).toEqual(['I', 'II', 'III']); // it takes up the place of the Greek wheel
    expect(reflector()).toBe('D');
    expect(current().reflector.pairs).toEqual(FIRST_UKW_D_PAIRS);
    const extras = section('Uhr and UKW-D');
    expect(extras.element.querySelector('[aria-label="UKW-D"]')?.querySelectorAll('[data-socket]')).toHaveLength(24); // J and Y have none
    expect(extras.line()).toBe('UKW-D wired');
    expect(extras.changed()).toBe(true);
    expect(extras.isOpen()).toBe(false);
    expect(extras.element.querySelector('[role="alert"]')).toBeNull();

    await type('UKW-D pairs', 'ab cd');
    expect(current().reflector).toEqual({ name: 'D', pairs: ['AB', 'CD'] });
    expect(extras.isOpen()).toBe(true);
    expect(extras.line()).toBe('1 problem');
    expect(extras.problem()).toBe(true);
    expect(extras.element.querySelector('[role="alert"]')?.textContent).toBe('The UKW-D needs all 12 cables.');

    await click('Random 12', extras.element);
    expect(extras.element.querySelector('[role="alert"]')).toBeNull();
    expect(extras.line()).toBe('UKW-D wired');
    expect(extras.isOpen()).toBe(true); // it never closes by itself
  });

  it('has no "Uhr and UKW-D" on a model with neither', async () => {
    const commercial = await open(settable);
    expect(commercial.headings()).not.toContain('Uhr and UKW-D');
    expect(commercial.element.textContent).not.toContain('Uhr attached');

    TestBed.resetTestingModule();
    const navy = await open(withModel(setting, sampleCatalog.models[1]));
    expect(navy.headings()).toEqual(['Change model', 'Plugboard board', 'Rings and reflector']);
  });

  it('plugs in cables at random, and takes them all out', async () => {
    const { click, current } = await open(setting);

    await click('Random 10');
    expect(new Set(current().plugboard.join('')).size).toBe(20);

    await click('Clear');
    expect(current().plugboard).toEqual([]);
  });

  it('sets the Uhr by its position or its code, and asks for ten cables', async () => {
    const { find, input, type, click, section, fixture, current } = await open(setting);
    const extras = section('Uhr and UKW-D');
    const warning = () => extras.element.querySelector('[role="alert"]')?.textContent;
    expect(extras.line()).toBe('Off');
    expect(extras.changed()).toBe(false);

    input('Uhr attached').click();
    await fixture.whenStable();
    expect(current().uhr).toEqual({ position: 0 });
    expect(warning()).toBe('The Uhr needs exactly 10 cables.');
    expect(extras.line()).toBe('1 problem');
    expect(extras.isOpen()).toBe(true);

    await click('Random 10');
    expect(warning()).toBeUndefined();
    expect(extras.line()).toBe('Uhr at 0');
    expect(extras.changed()).toBe(true);
    expect(find('[data-socket="' + current().plugboard[2][1] + '"] b').textContent).toBe('3b');

    const code = await type('Uhr code', 'kihg');
    expect(current().uhr).toEqual({ position: 12 });
    expect(input('Uhr position').value).toBe('12');
    expect(code.value).toBe('kihg');
    expect(extras.line()).toBe('Uhr at 12');

    await type('Uhr position', '40');
    expect(current().uhr).toEqual({ position: 12 }); // the dial ends at 39

    input('Uhr attached').click();
    await fixture.whenStable();
    expect(current().uhr).toBeNull();
    expect(extras.line()).toBe('Off');
  });

  it('shows the rings and the starts as numbers when asked', async () => {
    const { click, find, section, fixture } = await open(setting);
    const shown = (label: string) => find(`[aria-label="${label}"]`).getAttribute('aria-valuetext');
    expect(shown('Left rotor ring')).toBe('A');

    await click('01–26', section('Rings and reflector').element);
    fixture.detectChanges();

    expect(shown('Left rotor ring')).toBe('01');
    expect(shown('Left rotor start')).toBe('01');
  });

  it('lets a custom machine keep its wheels', async () => {
    const { element, slots, reflector, wheel, find, fixture, current } = await open({ ...setting, model: 'Custom' });

    expect(slots()).toEqual(['I', 'II', 'III']);
    expect(reflector()).toBe('B');
    expect(element.querySelector('[aria-label="Rotor box"]')).toBeNull();
    expect(element.querySelector('[aria-label="Reflector"]')).toBeNull();
    expect(element.querySelector('[data-chosen-model]')).toBeNull();
    expect(find('[aria-label="About this model"]').textContent).toContain('A custom machine, with wirings of its own.');

    wheel('Left rotor start', 'x');
    await fixture.whenStable();
    expect(current().rotors.map((r) => r.startingPosition)).toEqual(['X', 'A', 'A']);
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
  const keys = vi.fn();

  beforeEach(() => {
    keys.mockReset();
    TestBed.configureTestingModule({ providers: [{ provide: CipherGateway, useValue: { keys } }] });
  });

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

  it('has a counter on a model that counts', () => {
    const { element, set } = open();
    expect(element.querySelector('.counter')).toBeNull();

    const state = { positions: 'AAB', count: 12 };
    set({ message: message({ state }) });
    expect(element.querySelector('.counter b')?.textContent).toBe('0012');
  });

  it('only shows its start while a message is pasted', () => {
    const { element } = open({ typing: false });

    expect(element.querySelector('[aria-label="Left rotor position"]')).not.toBeNull();
    expect(element.querySelector('cipher-keyboard, enigma-lampboard, enigma-signal-path')).toBeNull();
  });

  describe('message key procedure', () => {
    /** As the page does: keeps the procedure and the start, and hands them back. */
    function procedure(key = setting) {
      const view = open({ message: message({}, key) });
      const starts: EnigmaState[] = [];
      let current: Partial<CipherMachineMessage<EnigmaMachineSetting, EnigmaState>> = {};
      const keep = (change: typeof current) => {
        current = { ...current, ...change };
        view.set({ message: message(current, key) });
      };
      view.component.procedureChange.subscribe((changed) => keep({ procedure: changed }));
      view.component.setStart.subscribe((state) => {
        starts.push(state);
        keep({ startState: state, state });
      });
      const fill = (index: number, text: string) => {
        const field = view.element.querySelectorAll<HTMLInputElement>('enigma-message-key input')[index];
        field.value = text;
        field.dispatchEvent(new Event('input'));
      };
      const button = (text: string) => {
        const found = [...view.element.querySelectorAll('button')].find((b) => b.textContent?.trim().startsWith(text));
        if (!found) {
          throw new Error(`No "${text}" button`);
        }
        return found;
      };
      const answer = (letters: string) =>
        keys.mockReturnValue(of({ steps: [...letters].map((output) => ({ ...sampleStep, output })) }));
      return { ...view, starts, fill, button, answer, keep, kept: () => current.procedure as MessageKeyProcedure };
    }

    it('enciphers the message key for the sender, and sets the rotors to it', () => {
      const { fill, button, answer, starts, find, kept, set } = procedure();
      expect(button('Type it').disabled).toBe(true);

      fill(0, 'wxc');
      button('Set rotors').click();
      fill(1, 'bla');
      answer('KCH');
      button('Type it').click();
      expect(keys).toHaveBeenCalledExactlyOnceWith('Enigma', { setting, positions: 'WXC', reflectorPosition: undefined, input: 'BLA' });
      expect(kept()).toEqual({ role: 'sending', base: 'WXC', key: 'BLA', indicator: 'KCH' });

      button('Set rotors to BLA').click();
      expect(starts).toEqual([{ positions: 'WXC' }, { positions: 'BLA' }]);

      set({ locked: true });
      expect(find('.header').textContent?.replace(/\s+/g, ' ').trim()).toBe('Send in front of the message: WXC KCH');
      expect(() => find('details')).toThrow(); // nothing left to do once the message has letters
    });

    it('deciphers the indicator for the receiver', () => {
      const { fill, button, answer, kept, starts } = procedure();

      button('Receiving').click();
      fill(0, 'WXC');
      fill(1, 'KCH');
      answer('BLA');
      button('Type it').click();
      button('Set rotors to BLA').click();

      expect(keys.mock.lastCall?.[1]).toMatchObject({ positions: 'WXC', input: 'KCH' });
      expect(kept()).toMatchObject({ key: 'BLA' });
      expect(starts).toEqual([{ positions: 'BLA' }]);
    });

    it('forgets the result when the letters it came from change', () => {
      const { fill, button, answer, kept } = procedure();
      fill(0, 'WXC');
      fill(1, 'BLA');
      answer('KCH');
      button('Type it').click();

      fill(0, 'WXD');

      expect(kept()).toEqual({ role: 'sending', base: 'WXD', key: 'BLA', indicator: '' });
    });

    it('takes a letter for the reflector too, if it can be set', () => {
      const { fill, button, starts } = procedure(settable);

      fill(0, 'QWER');
      button('Set rotors').click();

      expect(starts).toEqual([{ reflectorPosition: 'Q', positions: 'WER' }]);
    });

    it('says when the server does not answer', () => {
      const { fill, button, find, set } = procedure();
      fill(0, 'WXC');
      fill(1, 'BLA');
      keys.mockReturnValue(throwError(() => new Error('offline')));

      button('Type it').click();
      set({});

      expect(find('[role="alert"]').textContent).toContain("didn't answer");
      expect(button('Type it').disabled).toBe(false);
    });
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
