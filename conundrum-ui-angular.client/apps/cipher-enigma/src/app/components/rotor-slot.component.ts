import { Component, computed, input, output, signal } from '@angular/core';
import { ALPHABET, LetterWheelComponent, letterAt } from '@conundrum/cipher-kit';

/** The type of a dragged rotor's name, so that a slot takes nothing else that's dropped on it. */
const ROTOR_DRAG_TYPE = 'application/x-enigma-rotor';

export function dragRotor(event: DragEvent, name: string): void {
  event.dataTransfer?.setData(ROTOR_DRAG_TYPE, name);
}

/**
 * One wheel of the machine as the key sheet sets it: which wheel, and its ring, where it starts, or both. What else the
 * slot needs, such as a choice of reflectors, goes in its content.
 */
@Component({
  selector: 'enigma-rotor-slot',
  imports: [LetterWheelComponent],
  host: {
    '[class.selected]': 'selected()',
    '[class.over]': 'over()',
    '(dragover)': 'dragOver($event)',
    '(dragleave)': 'over.set(false)',
    '(drop)': 'drop($event)',
  },
  template: `
    <span class="slot">{{ slot() }}</span>
    @if (fillable()) {
      <button
        type="button"
        class="name"
        draggable="true"
        [attr.aria-label]="slot() + ': ' + name() + '. Choose a rotor'"
        [attr.aria-pressed]="selected()"
        (click)="choose.emit()"
        (dragstart)="dragRotor($event, name())"
      >
        {{ name() }}
      </button>
    } @else {
      <strong class="name">{{ name() }}</strong>
    }
    <small>{{ note() }}</small>
    <ng-content />
    @if (hasRing() || hasStart()) {
      <div>
        @if (hasRing()) {
          <cipher-letter-wheel
            caption="Ring"
            [label]="slot() + ' ring'"
            [numbers]="numbers()"
            [value]="ringLetter()"
            (valueChange)="ringChange.emit(ALPHABET.indexOf($event))"
          />
        }
        @if (hasStart()) {
          <cipher-letter-wheel
            caption="Start"
            [label]="slot() + ' start'"
            [numbers]="numbers()"
            [value]="start()"
            (valueChange)="startChange.emit($event)"
          />
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px;
      background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px;
    }
    :host(.selected) { border-color: var(--accent); box-shadow: 0 0 0 1px var(--accent); }
    :host(.over) { border-color: var(--amber); border-style: dashed; }
    .slot { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.1em; }
    .name { font: 800 28px var(--mono); }
    button.name { min-width: 3em; padding: 0 12px; background: var(--panel-3); cursor: grab; }
    small { color: var(--muted); text-align: center; }
    div { display: flex; gap: 10px; }
  `,
})
export class RotorSlotComponent {
  /** Which slot, e.g. "Left rotor". */
  readonly slot = input.required<string>();
  /** The wheel in it, e.g. "II". */
  readonly name = input.required<string>();
  readonly note = input('');
  /** 0-25: 0 is ring A, shown as 01. */
  readonly ring = input(0);
  readonly start = input('A');
  /** Whether it shows its Ring wheel. A fixed reflector has none. */
  readonly hasRing = input(true);
  /** Whether it shows its Start wheel. */
  readonly hasStart = input(true);
  /** Whether a rotor from the box fits in it. */
  readonly fillable = input(false);
  /** Whether the next rotor picked from the box goes in here. */
  readonly selected = input(false);
  /** Shows 01-26 instead of A-Z. */
  readonly numbers = input(false);

  readonly ringChange = output<number>();
  readonly startChange = output<string>();
  /** The slot was picked, to put a rotor in. */
  readonly choose = output<void>();
  /** The name of a rotor that was dropped on it. */
  readonly rotorDrop = output<string>();

  protected readonly ALPHABET = ALPHABET;
  protected readonly dragRotor = dragRotor;
  protected readonly ringLetter = computed(() => letterAt(this.ring()));
  protected readonly over = signal(false);

  protected dragOver(event: DragEvent): void {
    if (this.fillable() && event.dataTransfer?.types.includes(ROTOR_DRAG_TYPE)) {
      event.preventDefault(); // which is how an element says it takes the drop
      this.over.set(true);
    }
  }

  protected drop(event: DragEvent): void {
    this.over.set(false);
    const name = event.dataTransfer?.getData(ROTOR_DRAG_TYPE);
    if (this.fillable() && name) {
      event.preventDefault();
      this.rotorDrop.emit(name);
    }
  }
}
