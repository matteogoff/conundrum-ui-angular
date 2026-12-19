import { Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { SegmentOption, SegmentedComponent } from '@conundrum/cipher-kit';
import { EnigmaModel, hasRewirableReflector } from '../models/enigma-catalog';
import { EnigmaMachineSetting, ReflectorSetting, RotorSetting } from '../models/enigma-setting';
import { slotNames, startLetters, windowLetter } from '../models/enigma-setting.factory';
import { hasGreekWheel, withReflector, withRotor } from '../models/machine-parts';
import { RotorSlotComponent, dragRotor } from './rotor-slot.component';

/** Which wheels are in the machine, in what order, with their rings and starts. */
@Component({
  selector: 'enigma-wheel-order',
  imports: [RotorSlotComponent, SegmentedComponent],
  template: `
    <div class="top">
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
      <cipher-segmented label="Show rings and starts as" [options]="formats" [value]="format()" (valueChange)="format.set($event)" />
    </div>

    <div class="slots">
      <enigma-rotor-slot
        slot="Reflector"
        [name]="setting().reflector.name"
        [note]="reflectorNote()"
        [settable]="model()?.reflectorSettable ?? false"
        [numbers]="format() === 'numbers'"
        [ring]="setting().reflector.ringSetting ?? 0"
        [start]="windowLetter(setting().reflector)"
        (ringChange)="setReflector({ ringSetting: $event })"
        (startChange)="setReflector({ startingPosition: $event, position: null })"
      >
        @if (reflectors().length > 1) {
          <cipher-segmented label="Reflector" [options]="reflectors()" [value]="setting().reflector.name" (valueChange)="fitReflector($event)" />
        }
      </enigma-rotor-slot>
      @for (slot of slots(); track $index) {
        <enigma-rotor-slot
          [slot]="slot.title"
          [name]="slot.rotor.name"
          [note]="slot.note"
          [fillable]="slot.fillable"
          [selected]="slot.fillable && $index === next()"
          [numbers]="format() === 'numbers'"
          [ring]="slot.rotor.ringSetting"
          [start]="starts()[$index]"
          (ringChange)="setRotor($index, { ringSetting: $event })"
          (startChange)="setRotor($index, { startingPosition: $event, position: null })"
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
    .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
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
  readonly settingChange = output<EnigmaMachineSetting>();

  protected readonly windowLetter = windowLetter;
  protected readonly dragRotor = dragRotor;
  protected readonly formats: SegmentOption<'letters' | 'numbers'>[] = [
    { value: 'letters', name: 'A–Z' },
    { value: 'numbers', name: '01–26' },
  ];
  protected readonly format = signal<'letters' | 'numbers'>('letters');

  protected readonly starts = computed(() => startLetters(this.setting()));
  private readonly greek = computed(() => hasGreekWheel(this.setting(), this.model()));

  protected readonly slots = computed(() => {
    const { rotors } = this.setting();
    const names = slotNames(rotors.length);
    return rotors.map((rotor, i) => {
      const greek = this.greek() && i === 0;
      return { rotor, title: names[i], note: this.turnoverNote(rotor), greek, fillable: !!this.model() && !greek };
    });
  });

  protected readonly box = computed(() =>
    (this.model()?.rotors ?? []).map((rotor) => ({
      name: rotor.name,
      note: this.turnoverNote(rotor),
      slot: this.slots().find((slot) => slot.fillable && slot.rotor.name === rotor.name)?.title,
    })),
  );
  protected readonly reflectors = computed(() => (this.model()?.reflectors ?? []).map(({ name }) => ({ value: name, name })));
  protected readonly greekWheels = computed(() => (this.model()?.greekWheels ?? []).map(({ name }) => ({ value: name, name })));

  private readonly firstSlot = computed(() => (this.greek() ? 1 : 0));
  /** The slot that the next rotor from the box goes in: the leftmost, until another is picked or it is filled. */
  protected readonly next = linkedSignal<number>(() => this.firstSlot());

  protected readonly reflectorNote = computed(() => {
    const model = this.model();
    if (hasRewirableReflector(this.setting(), model)) {
      return 'wired below';
    }
    return model?.reflectorDriven ? 'moves while typing' : model?.reflectorSettable ? 'can be set' : 'fixed';
  });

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

  protected fitReflector(name: string): void {
    const model = this.model();
    if (model) {
      this.settingChange.emit(withReflector(this.setting(), model, name));
    }
  }

  protected setRotor(index: number, change: Partial<RotorSetting>): void {
    const rotors = this.setting().rotors.map((rotor, i) => (i === index ? { ...rotor, ...change } : rotor));
    this.settingChange.emit({ ...this.setting(), rotors });
  }

  protected setReflector(change: Partial<ReflectorSetting>): void {
    this.settingChange.emit({ ...this.setting(), reflector: { ...this.setting().reflector, ...change } });
  }

  private turnoverNote({ name, notches }: { name: string; notches?: string }): string {
    const model = this.model();
    const wheel = model && [...model.rotors, ...model.greekWheels].find((w) => w.name === name);
    const turnovers = wheel?.turnovers ?? notches ?? '';
    if (!turnovers) {
      return 'never turns the next';
    }
    if (model?.notchOnBody) {
      return 'notch on the body';
    }
    return turnovers.length > 3 ? `${turnovers.length} turnovers` : `turnover at ${[...turnovers].join(', ')}`;
  }
}
