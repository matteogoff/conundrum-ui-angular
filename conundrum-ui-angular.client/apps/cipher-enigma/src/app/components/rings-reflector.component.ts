import { Component, computed, input, output } from '@angular/core';
import { SegmentOption, SegmentedComponent } from '@conundrum/cipher-kit';
import { EnigmaModel } from '../models/enigma-catalog';
import { EnigmaMachineSetting, ReflectorSetting } from '../models/enigma-setting';
import { slotNames, windowLetter } from '../models/enigma-setting.factory';
import { withReflector } from '../models/machine-parts';
import { reflectorNote, turnoverNote } from '../models/model-info';
import { RotorSlotComponent } from './rotor-slot.component';

type Format = 'letters' | 'numbers';

/** The ring of every wheel, and which reflector is in the machine, with its own ring and start where it has them. */
@Component({
  selector: 'enigma-rings-reflector',
  imports: [RotorSlotComponent, SegmentedComponent],
  template: `
    <cipher-segmented
      label="Show rings and starts as"
      [options]="formats"
      [value]="numbers() ? 'numbers' : 'letters'"
      (valueChange)="numbersChange.emit($event === 'numbers')"
    />

    <div class="slots">
      <enigma-rotor-slot
        slot="Reflector"
        [name]="setting().reflector.name"
        [note]="reflectorNote()"
        [hasRing]="settable()"
        [hasStart]="settable()"
        [numbers]="numbers()"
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
          [hasStart]="false"
          [numbers]="numbers()"
          [ring]="slot.rotor.ringSetting"
          (ringChange)="setRing($index, $event)"
        />
      }
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: flex-start; gap: 12px; }
    .slots { display: flex; flex-wrap: wrap; gap: 12px; }
    @media (max-width: 760px) {
      .slots { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; align-self: stretch; }
    }
  `,
})
export class RingsReflectorComponent {
  readonly setting = input.required<EnigmaMachineSetting>();
  /** `undefined` for a custom machine: its rings can be set, but its reflector can't be changed. */
  readonly model = input<EnigmaModel>();
  /** Shows the rings and starts as 01-26 instead of A-Z. */
  readonly numbers = input(false);

  readonly settingChange = output<EnigmaMachineSetting>();
  /** The other way of showing rings and starts was picked. It goes for the whole form. */
  readonly numbersChange = output<boolean>();

  protected readonly windowLetter = windowLetter;
  protected readonly formats: SegmentOption<Format>[] = [
    { value: 'letters', name: 'A–Z' },
    { value: 'numbers', name: '01–26' },
  ];

  protected readonly slots = computed(() => {
    const { rotors } = this.setting();
    const names = slotNames(rotors.length);
    return rotors.map((rotor, i) => ({ rotor, title: names[i], note: turnoverNote(rotor, this.model()) }));
  });
  protected readonly reflectors = computed(() => (this.model()?.reflectors ?? []).map(({ name }) => ({ value: name, name })));
  protected readonly settable = computed(() => this.model()?.reflectorSettable ?? false);
  protected readonly reflectorNote = computed(() => reflectorNote(this.setting(), this.model()));

  protected fitReflector(name: string): void {
    const model = this.model();
    if (model) {
      this.settingChange.emit(withReflector(this.setting(), model, name));
    }
  }

  protected setRing(index: number, ringSetting: number): void {
    const rotors = this.setting().rotors.map((rotor, i) => (i === index ? { ...rotor, ringSetting } : rotor));
    this.settingChange.emit({ ...this.setting(), rotors });
  }

  protected setReflector(change: Partial<ReflectorSetting>): void {
    this.settingChange.emit({ ...this.setting(), reflector: { ...this.setting().reflector, ...change } });
  }
}
