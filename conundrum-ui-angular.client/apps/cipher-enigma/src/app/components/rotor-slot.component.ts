import { Component, computed, input, output } from '@angular/core';
import { ALPHABET, LetterWheelComponent, letterAt } from '@conundrum/cipher-kit';

/** One wheel of the machine as the key sheet sets it: which wheel, its ring and where it starts. */
@Component({
  selector: 'enigma-rotor-slot',
  imports: [LetterWheelComponent],
  template: `
    <span class="slot">{{ slot() }}</span>
    <strong>{{ name() }}</strong>
    <small>{{ note() }}</small>
    <div>
      <cipher-letter-wheel
        caption="Ring"
        [label]="slot() + ' ring'"
        [numbers]="true"
        [value]="ringLetter()"
        (valueChange)="ringChange.emit(ALPHABET.indexOf($event))"
      />
      <cipher-letter-wheel
        caption="Start"
        [label]="slot() + ' start'"
        [value]="start()"
        (valueChange)="startChange.emit($event)"
      />
    </div>
  `,
  styles: `
    :host {
      display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px;
      background: var(--panel-2); border: 1px solid var(--line); border-radius: 12px;
    }
    .slot { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.1em; }
    strong { font: 800 28px var(--mono); }
    small { color: var(--muted); }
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
  readonly ring = input.required<number>();
  readonly start = input.required<string>();

  readonly ringChange = output<number>();
  readonly startChange = output<string>();

  protected readonly ALPHABET = ALPHABET;
  protected readonly ringLetter = computed(() => letterAt(this.ring()));
}
