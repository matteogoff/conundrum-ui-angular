import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CipherConfigurator, keptText } from '@conundrum/cipher-kit';
import { PlugboardComponent } from './components/plugboard.component';
import { RotorSlotComponent } from './components/rotor-slot.component';
import { EnigmaCatalog, modelOf } from './models/enigma-catalog';
import { EnigmaMachineSetting, ReflectorSetting, RotorSetting } from './models/enigma-setting';
import { parseStartLetters, slotNames, startLetters, windowLetter, withStartLetters } from './models/enigma-setting.factory';
import { KeySheetPipe } from './models/key-sheet.pipe';
import { parsePairs } from './models/plug-pairs';

/**
 * Edits an Enigma setting: the rings, the start positions and the plugboard. The text fields and the wheels and board
 * show the same setting, so either can be used. Choosing the model, the wheels and the reflector comes with the full
 * Settings page (phase 4 of docs/ui/enigma-ui-plan.md); until then a setting keeps the ones it has.
 */
@Component({
  selector: 'enigma-configurator',
  imports: [FormsModule, KeySheetPipe, PlugboardComponent, RotorSlotComponent],
  template: `
    <div class="slots">
      @if (model()?.reflectorSettable) {
        <enigma-rotor-slot
          slot="Reflector"
          note="can be set"
          [name]="setting().reflector.name"
          [ring]="setting().reflector.ringSetting ?? 0"
          [start]="windowLetter(setting().reflector)"
          (ringChange)="setReflector({ ringSetting: $event })"
          (startChange)="setReflector({ startingPosition: $event, position: null })"
        />
      }
      @for (slot of slots(); track $index) {
        <enigma-rotor-slot
          [slot]="slot.title"
          [name]="slot.rotor.name"
          [note]="slot.note"
          [ring]="slot.rotor.ringSetting"
          [start]="starts()[$index]"
          (ringChange)="setRotor($index, { ringSetting: $event })"
          (startChange)="setRotor($index, { startingPosition: $event, position: null })"
        />
      }
    </div>

    <label>
      Starting positions
      <input
        class="mono"
        autocomplete="off"
        spellcheck="false"
        [attr.maxlength]="setting().rotors.length"
        [ngModel]="startText()"
        (ngModelChange)="typeStart($event)"
      />
    </label>

    @if (model()?.hasPlugboard ?? true) {
      <label>
        Plugboard pairs
        <input
          class="mono"
          placeholder="AB CD EF"
          autocomplete="off"
          spellcheck="false"
          [ngModel]="pairsText()"
          (ngModelChange)="typePairs($event)"
        />
      </label>
      <enigma-plugboard [pairs]="setting().plugboard" [max]="model()?.maxPlugPairs ?? 13" (pairsChange)="setPairs($event)" />
    }

    <p class="mono">{{ setting() | keySheet }}</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
    .slots { display: flex; flex-wrap: wrap; gap: 12px; }
    label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
    .mono { font-family: var(--mono); letter-spacing: 0.04em; }
    input { color: var(--text); text-transform: uppercase; }
    input::placeholder { text-transform: none; }
    p { margin: 0; font-size: 12px; color: var(--amber); overflow-wrap: anywhere; }
  `,
})
export class EnigmaConfiguratorComponent implements CipherConfigurator<EnigmaMachineSetting, EnigmaCatalog> {
  readonly setting = input.required<EnigmaMachineSetting>();
  readonly catalog = input.required<EnigmaCatalog>();
  readonly settingChange = output<EnigmaMachineSetting>();

  protected readonly windowLetter = windowLetter;
  protected readonly model = computed(() => modelOf(this.setting(), this.catalog()));
  protected readonly starts = computed(() => startLetters(this.setting()));

  protected readonly slots = computed(() => {
    const { rotors } = this.setting();
    const names = slotNames(rotors.length);
    return rotors.map((rotor, i) => ({ rotor, title: names[i], note: this.turnoverNote(rotor) }));
  });

  protected readonly startText = keptText(this.starts, (text) => parseStartLetters(text, this.setting().rotors.length));
  protected readonly pairsText = keptText(
    () => this.setting().plugboard.join(' '),
    (text) => parsePairs(text).join(' '),
  );

  protected typeStart(text: string): void {
    this.startText.set(text);
    this.settingChange.emit(withStartLetters(this.setting(), parseStartLetters(text, this.setting().rotors.length)));
  }

  protected typePairs(text: string): void {
    this.pairsText.set(text);
    this.setPairs(parsePairs(text));
  }

  protected setPairs(plugboard: string[]): void {
    this.settingChange.emit({ ...this.setting(), plugboard });
  }

  protected setRotor(index: number, change: Partial<RotorSetting>): void {
    const rotors = this.setting().rotors.map((rotor, i) => (i === index ? { ...rotor, ...change } : rotor));
    this.settingChange.emit({ ...this.setting(), rotors });
  }

  protected setReflector(change: Partial<ReflectorSetting>): void {
    this.settingChange.emit({ ...this.setting(), reflector: { ...this.setting().reflector, ...change } });
  }

  private turnoverNote({ name, notches }: RotorSetting): string {
    const model = this.model();
    const wheel = model && [...model.rotors, ...model.greekWheels].find((w) => w.name === name);
    const turnovers = wheel?.turnovers ?? notches ?? '';
    if (!turnovers) {
      return 'never turns the next';
    }
    return turnovers.length > 3 ? `${turnovers.length} turnovers` : `turnover at ${[...turnovers].join(', ')}`;
  }
}
