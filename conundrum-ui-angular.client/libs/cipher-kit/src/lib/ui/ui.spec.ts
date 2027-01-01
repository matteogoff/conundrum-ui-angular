import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AboutComponent, DOCS_URL } from './about.component';
import { ALPHABET, keywordAlphabet, letterAt, missingLetters, ringNumber, shuffled } from './alphabet';
import { keptText } from './kept-text';
import { KeyboardComponent } from './keyboard.component';
import { LetterWheelComponent } from './letter-wheel.component';
import { SectionComponent } from './section.component';
import { SegmentedComponent } from './segmented.component';

describe('alphabet', () => {
  it('wraps at either end', () => {
    expect([letterAt(0), letterAt(26), letterAt(-1)]).toEqual(['A', 'A', 'Z']);
    expect([ringNumber(0), ringNumber(25)]).toEqual(['01', '26']);
  });

  it('shuffles without losing a letter', () => {
    const letters = shuffled(ALPHABET);

    expect(letters.join('')).not.toBe(ALPHABET);
    expect([...letters].sort().join('')).toBe(ALPHABET);
  });

  it('makes an alphabet from a keyword', () => {
    expect(keywordAlphabet('Kryptos')).toBe('KRYPTOSABCDEFGHIJLMNQUVWXZ');
    expect(keywordAlphabet('hello, world')).toBe('HELOWRDABCFGIJKMNPQSTUVXYZ');
    expect(keywordAlphabet('')).toBe(ALPHABET);
  });

  it.each([
    [ALPHABET, ''],
    ['ZYXWVUTSRQPONMLKJIHGFEDCBA', ''],
    ['BBCDEFGHIJKLMNOPQRSTUVWXYZ', 'A'],
    ['ABCDEFGHIJKLMNOPQRSTUVWX', 'YZ'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXY1', 'Z'],
    ['', ALPHABET],
  ])('names the letters that "%s" lacks', (letters, missing) => {
    expect(missingLetters(letters)).toBe(missing);
  });
});

describe('keptText', () => {
  it('keeps what was typed while it means the same, and follows the value otherwise', () => {
    const value = signal('AB CD');
    const text = keptText(value, (typed) => typed.toUpperCase().split(/[\s,]+/).filter(Boolean).join(' '));
    expect(text()).toBe('AB CD');

    text.set('ab, cd, e');
    value.set('AB CD E');
    expect(text()).toBe('ab, cd, e');

    value.set('XY');
    expect(text()).toBe('XY');
  });
});

describe('SegmentedComponent', () => {
  it('shows which option is on and reports a change to another', () => {
    const fixture = TestBed.createComponent(SegmentedComponent);
    fixture.componentRef.setInput('options', [{ value: 'a', name: 'First' }, { value: 'b', name: 'Second' }]);
    fixture.componentRef.setInput('value', 'a');
    fixture.componentRef.setInput('label', 'Which one');
    const chosen: string[] = [];
    fixture.componentInstance.valueChange.subscribe((value) => chosen.push(value));
    fixture.detectChanges();

    const buttons: HTMLButtonElement[] = [...fixture.nativeElement.querySelectorAll('button')];
    expect(buttons.map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    buttons.forEach((b) => b.click());

    expect(chosen).toEqual(['b']);
  });
});

describe('LetterWheelComponent', () => {
  function wheel(value: string, inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(LetterWheelComponent);
    for (const [name, v] of Object.entries({ value, label: 'Left rotor start', ...inputs })) {
      fixture.componentRef.setInput(name, v);
    }
    const turned: string[] = [];
    fixture.componentInstance.valueChange.subscribe((letter) => turned.push(letter));
    fixture.detectChanges();
    const element: HTMLElement = fixture.nativeElement;
    const key = (name: string) => element.dispatchEvent(new KeyboardEvent('keydown', { key: name, cancelable: true }));
    return { element, turned, key };
  }

  it('is a spinbutton that says which letter it shows', () => {
    const { element } = wheel('C');

    expect(element.getAttribute('role')).toBe('spinbutton');
    expect(element.getAttribute('aria-label')).toBe('Left rotor start');
    expect(element.getAttribute('aria-valuenow')).toBe('3');
    expect(element.getAttribute('aria-valuetext')).toBe('C');
    expect(element.tabIndex).toBe(0);
  });

  it('shows ring numbers', () => {
    expect(wheel('C', { numbers: true }).element.getAttribute('aria-valuetext')).toBe('03');
  });

  it('turns with the arrow keys, wrapping, and jumps to a typed letter', () => {
    const { turned, key } = wheel('Z');

    ['ArrowUp', 'ArrowDown', 'Home', 'q'].forEach(key);

    expect(turned).toEqual(['A', 'Y', 'A', 'Q']);
  });

  it('leaves keys it does not use alone', () => {
    const { turned, key } = wheel('C');

    expect(key('Tab')).toBe(true);
    expect(key('ArrowUp')).toBe(false); // handled
    expect(turned).toEqual(['D']);
  });

  it('turns with its buttons and the scroll wheel', () => {
    const { element, turned } = wheel('C');

    element.querySelectorAll('button').forEach((button) => button.click());
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));

    expect(turned).toEqual(['D', 'B', 'D']);
  });

  it('does not turn while disabled', () => {
    const { element, turned, key } = wheel('C', { disabled: true });

    key('ArrowUp');
    element.querySelector('button')?.click();
    element.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));

    expect(turned).toEqual([]);
    expect(element.tabIndex).toBe(-1);
  });
});

describe('KeyboardComponent', () => {
  function keyboard(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(KeyboardComponent);
    for (const [name, value] of Object.entries({ rows: ['QWE', 'ASD'], extra: ' -', ...inputs })) {
      fixture.componentRef.setInput(name, value);
    }
    const events: string[] = [];
    fixture.componentInstance.press.subscribe((key) => events.push(`${key}↓`));
    fixture.componentInstance.release.subscribe(() => events.push('↑'));
    fixture.detectChanges();
    document.body.append(fixture.nativeElement);
    const type = (event: 'keydown' | 'keyup', key: string, target: EventTarget = document.body, init: KeyboardEventInit = {}) =>
      target.dispatchEvent(new KeyboardEvent(event, { key, bubbles: true, cancelable: true, ...init }));
    return { element: fixture.nativeElement as HTMLElement, events, type };
  }

  it('gives the extra characters a row of their own', () => {
    const rows = [...keyboard().element.querySelectorAll('.row')].map((row) => row.textContent?.replace(/\s/g, ''));
    expect(rows).toEqual(['QWE', 'ASD', '␣-']);
  });

  it('sizes its keys to the longest row of letters, and wraps a longer row of extras', () => {
    const { element } = keyboard({ extra: ' -.,' });
    expect(element.style.getPropertyValue('--key-cols')).toBe('3');
    expect([...element.querySelectorAll('.row')].map((row) => row.classList.contains('wraps'))).toEqual([false, false, true]);
  });

  it('holds a key of the physical keyboard, ignoring its repeats', () => {
    const { events, type } = keyboard();

    type('keydown', 'q');
    type('keydown', 'q', document.body, { repeat: true });
    type('keyup', 'q');
    type('keydown', ' ');

    expect(events).toEqual(['Q↓', '↑', ' ↓']);
  });

  it('loses no letter when the next key goes down before the last one is up', () => {
    const { events, type } = keyboard();

    type('keydown', 'q');
    type('keydown', 'w');
    type('keyup', 'q');
    type('keyup', 'w');

    expect(events).toEqual(['Q↓', '↑', 'W↓', '↑']);
  });

  it('holds a key while the pointer is down', () => {
    const { element, events } = keyboard();

    element.querySelector('button')?.dispatchEvent(new Event('pointerdown'));
    document.dispatchEvent(new Event('pointerup'));

    expect(events).toEqual(['Q↓', '↑']);
  });

  it('leaves shortcuts, other keys and typing in fields alone', () => {
    const { events, type } = keyboard();
    const field = document.createElement('input');
    document.body.append(field);

    type('keydown', 'q', field);
    type('keydown', 'q', document.body, { ctrlKey: true });
    type('keydown', 'z');

    expect(events).toEqual([]);
    field.remove();
  });

  it('presses nothing while disabled', () => {
    const { events, type } = keyboard({ disabled: true });
    type('keydown', 'q');
    expect(events).toEqual([]);
  });
});

describe('SectionComponent', () => {
  function section(inputs: Record<string, unknown> = {}) {
    const fixture = TestBed.createComponent(SectionComponent);
    fixture.componentRef.setInput('heading', 'Moving parts');
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
    const details: HTMLDetailsElement = fixture.nativeElement.querySelector('details');
    /** What a click on the heading does: the browser flips `open`, then says so. */
    const toggle = () => {
      details.open = !details.open;
      details.dispatchEvent(new Event('toggle'));
      fixture.detectChanges();
    };
    return { fixture, details, toggle, line: () => details.querySelector('summary span') as HTMLElement };
  }

  it('starts closed and says what is inside', () => {
    const { details, line } = section({ summary: 'Speed 0: it stays put' });

    expect(details.open).toBe(false);
    expect(details.querySelector('summary b')?.textContent).toBe('Moving parts');
    expect(line().textContent).toBe('Speed 0: it stays put');
    expect(line().classList.contains('changed')).toBe(false);
  });

  it('marks a line that names something set', () => {
    const { line } = section({ summary: 'Speed 3', changed: true });

    expect(line().classList.contains('changed')).toBe(true);
  });

  it('opens itself for a problem, says it in the heading, and stays open once it is fixed', () => {
    const { fixture, details, line } = section({ summary: 'Speed 3' });

    fixture.componentRef.setInput('problem', '1 problem');
    fixture.detectChanges();
    expect(details.open).toBe(true);
    expect(line().textContent).toBe('1 problem');
    expect(line().classList.contains('problem')).toBe(true);

    fixture.componentRef.setInput('problem', '');
    fixture.detectChanges();
    expect(details.open).toBe(true);
    expect(line().textContent).toBe('Speed 3');
  });

  it('leaves the user to open and close it', () => {
    const { fixture, details, toggle } = section();

    toggle();
    fixture.componentRef.setInput('summary', 'Speed 4');
    fixture.detectChanges();
    expect(details.open).toBe(true);

    toggle();
    fixture.componentRef.setInput('summary', 'Speed 5');
    fixture.detectChanges();
    expect(details.open).toBe(false);
  });
});

describe('AboutComponent', () => {
  const about = { summary: 'Swaps letters for fruit.', description: 'A made-up cipher that swaps every letter for a fruit.' };

  function panel(providers: unknown[] = [], page = 'ciphers/fruit.html') {
    TestBed.configureTestingModule({ providers: providers as never[] });
    const fixture = TestBed.createComponent(AboutComponent);
    fixture.componentRef.setInput('heading', 'About the fruit cipher');
    fixture.componentRef.setInput('about', about);
    fixture.componentRef.setInput('page', page);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the paragraph, with a link to the cipher\'s page on the docs site', () => {
    const element = panel([{ provide: DOCS_URL, useValue: 'https://docs.example/' }]);

    expect(element.querySelector('h3')?.textContent).toBe('About the fruit cipher');
    expect(element.querySelector('p')?.textContent).toContain(about.description);
    expect(element.querySelector('a')?.getAttribute('href')).toBe('https://docs.example/ciphers/fruit.html');
  });

  it('has no link where there is no docs site, or no page', () => {
    expect(panel().querySelector('a')).toBeNull();
  });

  it('has no link for a cipher with no page', () => {
    expect(panel([{ provide: DOCS_URL, useValue: 'https://docs.example/' }], '').querySelector('a')).toBeNull();
  });
});
