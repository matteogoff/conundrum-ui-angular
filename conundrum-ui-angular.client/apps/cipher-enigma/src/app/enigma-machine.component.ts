import { Component, computed, input, output, signal } from '@angular/core';
import { CipherKeyStep, CipherMachineMessage, CipherMachineView, KeyboardComponent, LetterWheelComponent } from '@conundrum/cipher-kit';
import { LampboardComponent } from './components/lampboard.component';
import { MessageKeyComponent } from './components/message-key.component';
import { SignalPathComponent } from './components/signal-path.component';
import { EnigmaCatalog, modelOf } from './models/enigma-catalog';
import { EnigmaKeyStep, EnigmaState } from './models/enigma-keys';
import { EnigmaMachineSetting } from './models/enigma-setting';
import { slotNames } from './models/enigma-setting.factory';
import { reflectorLabel } from './models/key-sheet.pipe';
import { MessageKeyProcedure } from './models/message-key';
import { QWERTZ } from './models/plug-pairs';

/**
 * The Enigma as its operator sees it: wheels in their windows, the counter if it has one, lamps, keys, and the way the
 * current took.
 */
@Component({
  selector: 'enigma-machine',
  imports: [KeyboardComponent, LampboardComponent, LetterWheelComponent, MessageKeyComponent, SignalPathComponent],
  template: `
    <div class="windows">
      @if (message().state.reflectorPosition; as letter) {
        <div>
          <span>{{ reflectorLabel(message().key.reflector) }}</span>
          <cipher-letter-wheel label="Reflector position" [large]="true" [value]="letter" [disabled]="locked()" (valueChange)="turnReflector($event)" />
        </div>
      } @else {
        <span>{{ reflectorLabel(message().key.reflector) }}</span>
      }
      @for (window of windows(); track $index) {
        <div>
          <span>{{ window.rotor }}</span>
          <cipher-letter-wheel
            [label]="window.slot + ' position'"
            [large]="true"
            [value]="window.letter"
            [disabled]="locked()"
            (valueChange)="turnRotor($index, $event)"
          />
        </div>
      }
      @if (counter(); as count) {
        <div class="counter"><span>Counter</span><b>{{ count }}</b></div>
      }
    </div>
    <enigma-message-key
      [setting]="message().key"
      [start]="message().startState"
      [locked]="locked()"
      [procedure]="procedure()"
      (procedureChange)="procedureChange.emit($event)"
      (setStart)="setStart.emit($event)"
    />
    @if (typing()) {
      <p class="event" aria-live="polite">{{ event() }}</p>
      <enigma-lampboard [lit]="lit()" />
      <cipher-keyboard [rows]="rows" [extra]="message().key.bypassCharacters" (press)="onPress($event)" (release)="held.set(null)" />
    }
    @if (model()?.hasPlugboard ?? true) {
      <p>{{ message().key.uhr ? 'Uhr cables' : 'Plugboard' }}: <b>{{ message().key.plugboard.join(' ') || 'none' }}</b></p>
    }
    @if (typing()) {
      <enigma-signal-path [step]="trace()" />
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 22px 16px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); }
    .windows { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 16px; padding: 14px 20px; background: var(--well); border: 1px solid var(--line); border-radius: 16px; }
    .windows div { display: flex; flex-direction: column; align-items: center; gap: 6px; }
    .windows span { font: 700 13px var(--mono); color: var(--muted); }
    .counter b { padding: 8px 10px; background: var(--bg); border: 1px solid var(--line); border-radius: 8px; font-size: 20px; letter-spacing: 0.15em; }
    p { margin: 0; color: var(--muted); font-size: 12.5px; }
    .event { min-height: 1.45em; }
    b { font-family: var(--mono); color: var(--text); }
    enigma-message-key:empty { display: none; }
    enigma-signal-path { width: 100%; max-width: 520px; }
    @media (max-width: 760px) {
      :host { padding: 12px 6px; gap: 12px; }
      .windows { gap: 8px; padding: 10px; }
    }
  `,
})
export class EnigmaMachineComponent implements CipherMachineView<EnigmaMachineSetting, EnigmaState, EnigmaCatalog> {
  readonly message = input.required<CipherMachineMessage<EnigmaMachineSetting, EnigmaState>>();
  readonly catalog = input.required<EnigmaCatalog>();
  readonly locked = input.required<boolean>();
  readonly typing = input(true);
  readonly press = output<string>();
  readonly setStart = output<EnigmaState>();
  readonly procedureChange = output<unknown>();

  protected readonly rows = QWERTZ;
  protected readonly reflectorLabel = reflectorLabel;
  protected readonly model = computed(() => modelOf(this.message().key, this.catalog()));
  protected readonly trace = computed(() => this.message().lastStep?.trace as EnigmaKeyStep | undefined);

  protected readonly procedure = computed(() => this.message().procedure as MessageKeyProcedure | undefined);
  /** What the counter shows: its last four digits. */
  protected readonly counter = computed(() => {
    const { count } = this.message().state;
    return count === undefined ? null : String(count % 10_000).padStart(4, '0');
  });

  protected readonly windows = computed(() => {
    const { key, state } = this.message();
    const slots = slotNames(key.rotors.length);
    return key.rotors.map((rotor, i) => ({ slot: slots[i], rotor: rotor.name, letter: state.positions[i] }));
  });

  /** The key that is down, with the last answer from before it. */
  protected readonly held = signal<{ key: string; before: CipherKeyStep | undefined } | null>(null);
  /** The lamp lights once the held key has been answered, and goes out when the key comes up. */
  protected readonly lit = computed(() => {
    const held = this.held();
    const last = this.message().lastStep;
    return held && last && last !== held.before && last.input === held.key ? last.output : null;
  });

  /** What was worth noticing about the last key: anything beyond the right rotor's ordinary step. */
  protected readonly event = computed(() => {
    const step = this.trace();
    const { rotors } = this.message().key;
    if (!step) {
      return '';
    }
    const moved = step.steppedRotors.filter((i) => i < rotors.length - 1).map((i) => rotors[i].name);
    return [
      step.doubleStep ? `Double step: ${moved.join(' and ')} moved together.` : moved.length ? `Turnover: ${moved.join(' and ')} moved on.` : '',
      step.reflectorStepped ? 'The reflector moved.' : '',
    ].join(' ').trim();
  });

  protected onPress(key: string): void {
    this.held.set({ key, before: this.message().lastStep });
    this.press.emit(key);
  }

  protected turnRotor(index: number, letter: string): void {
    const { startState } = this.message();
    const positions = [...startState.positions].map((l, i) => (i === index ? letter : l)).join('');
    this.setStart.emit({ ...startState, positions });
  }

  protected turnReflector(reflectorPosition: string): void {
    this.setStart.emit({ ...this.message().startState, reflectorPosition });
  }
}
