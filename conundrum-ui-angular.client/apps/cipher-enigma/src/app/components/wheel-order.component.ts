import { Component, computed, input, linkedSignal, output } from '@angular/core';
import { SegmentedComponent } from '@conundrum/cipher-kit';
import { EnigmaModel } from '../models/enigma-catalog';
import { EnigmaMachineSetting } from '../models/enigma-setting';
import { slotNames, startLetters } from '../models/enigma-setting.factory';
import { hasGreekWheel, withRotor } from '../models/machine-parts';
import { turnoverNote } from '../models/model-info';
import { RotorSlotComponent, dragRotor } from './rotor-slot.component';

/** Which rotors are in the machine, in what order, and where each one starts. */
@Component({
  selector: 'enigma-wheel-order',
  imports: [RotorSlotComponent, SegmentedComponent],
  template: `
    @if (model()) {
      <div class="box" role="group" aria-label="Rotor box">
        @for (rotor of box(); track rotor.name) {
          <button
            type="button"
            draggable="true"
            [class.used]="rotor.slot"
            [attr.aria-label]="'Rotor ' + rotor.name + (rotor.slot ? ', in use: ' + rotor.slot : '')"
            [title]="rotor.note"
            (click)="fill(rotor.name)"
            (dragstart)="dragRotor($event, rotor.name)"
          >
            {{ rotor.name }}
          </button>
        }
      </div>
    }

    <div class="slots">
      @for (slot of slots(); track $index) {
        <enigma-rotor-slot
          [slot]="slot.title"
          [name]="slot.rotor.name"
          [note]="slot.note"
          [fillable]="slot.fillable"
          [selected]="slot.fillable && $index === next()"
          [hasRing]="false"
          [numbers]="numbers()"
          [start]="starts()[$index]"
          (startChange)="setStart($index, $event)"
          (choose)="next.set($index)"
          (rotorDrop)="put($index, $event)"
        >
          @if (slot.greek) {
            <cipher-segmented label="Greek wheel" [options]="greekWheels()" [value]="slot.rotor.name" (valueChange)="put($index, $event)" />
          }
        </enigma-rotor-slot>
      }
    </div>
    @if (model()) {
      <p>Pick a slot, then a rotor from the box, or drag one to the other. To turn a wheel, scroll or drag it, or use the arrow keys or a letter.</p>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .box { display: flex; flex-wrap: wrap; gap: 8px; }
    .box button { min-width: 48px; padding: 8px 10px; font: 700 14px var(--mono); background: var(--panel-2); cursor: grab; }
    .box .used { color: var(--muted); border-style: dashed; }
    .slots { display: flex; flex-wrap: wrap; gap: 12px; }
    p { margin: 0; font-size: 12px; color: var(--muted); }
    @media (max-width: 760px) {
      .slots { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
    }
  `,
})
export class WheelOrderComponent {
  readonly setting = input.required<EnigmaMachineSetting>();
  /** `undefined` for a custom machine: its wheels can be set, but not changed. */
  readonly model = input<EnigmaModel>();
  /** Shows the starts as 01-26 instead of A-Z. */
  readonly numbers = input(false);
  readonly settingChange = output<EnigmaMachineSetting>();

  protected readonly dragRotor = dragRotor;

  protected readonly starts = computed(() => startLetters(this.setting()));
  private readonly greek = computed(() => hasGreekWheel(this.setting(), this.model()));

  protected readonly slots = computed(() => {
    const { rotors } = this.setting();
    const names = slotNames(rotors.length);
    return rotors.map((rotor, i) => {
      const greek = this.greek() && i === 0;
      return { rotor, title: names[i], note: turnoverNote(rotor, this.model()), greek, fillable: !!this.model() && !greek };
    });
  });

  protected readonly box = computed(() =>
    (this.model()?.rotors ?? []).map((rotor) => ({
      name: rotor.name,
      note: turnoverNote(rotor, this.model()),
      slot: this.slots().find((slot) => slot.fillable && slot.rotor.name === rotor.name)?.title,
    })),
  );
  protected readonly greekWheels = computed(() => (this.model()?.greekWheels ?? []).map(({ name }) => ({ value: name, name })));

  private readonly firstSlot = computed(() => (this.greek() ? 1 : 0));
  /** The slot that the next rotor from the box goes in: the leftmost, until another is picked or it is filled. */
  protected readonly next = linkedSignal<number>(() => this.firstSlot());

  protected fill(name: string): void {
    const slot = this.next();
    this.put(slot, name);
    this.next.set(slot + 1 < this.setting().rotors.length ? slot + 1 : this.firstSlot());
  }

  protected put(slot: number, name: string): void {
    if (this.setting().rotors[slot].name !== name) {
      this.settingChange.emit(withRotor(this.setting(), slot, name));
    }
  }

  /** Clears any saved position, which would win over the start letter. */
  protected setStart(index: number, startingPosition: string): void {
    const rotors = this.setting().rotors.map((rotor, i) => (i === index ? { ...rotor, startingPosition, position: null } : rotor));
    this.settingChange.emit({ ...this.setting(), rotors });
  }
}
