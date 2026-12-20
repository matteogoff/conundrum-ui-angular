import { Component, computed, input, output } from '@angular/core';
import {
  CipherMachineMessage,
  CipherMachineView,
  DIRECTIONS,
  KeyboardComponent,
  LetterWheelComponent,
  SegmentedComponent,
} from '@conundrum/cipher-kit';
import { AlphabetStripComponent } from './components/alphabet-strip.component';
import { CaesarCatalog, CaesarSetting, CaesarState, stepOf } from './models/caesar';

/** The Caesar machine: its position, which way it runs, the alphabet and the keys. */
@Component({
  selector: 'caesar-machine',
  imports: [AlphabetStripComponent, KeyboardComponent, LetterWheelComponent, SegmentedComponent],
  template: `
    <div class="windows">
      <cipher-letter-wheel
        label="Position"
        caption="Position"
        [large]="true"
        [value]="message().state.position"
        [disabled]="locked()"
        (valueChange)="change({ position: $event })"
      />
      <cipher-segmented
        label="Direction"
        [options]="directions"
        [value]="message().state.direction"
        [disabled]="locked()"
        (valueChange)="change({ direction: $event })"
      />
    </div>

    <caesar-alphabet-strip [map]="message().key.map" [current]="message().state.position" [step]="step()" />

    @if (typing()) {
      <p>
        @if (message().lastStep; as step) {
          <b>{{ step.input }}</b> became <b>{{ step.output }}</b>
        } @else {
          {{ movement() }}
        }
      </p>
      <cipher-keyboard [rows]="rows" [extra]="message().key.bypassCharacters" (press)="press.emit($event)" />
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 22px 16px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); }
    .windows { display: flex; align-items: center; gap: 24px; padding: 14px 20px; background: var(--well); border: 1px solid var(--line); border-radius: 16px; }
    p { margin: 0; color: var(--muted); }
    b { font-family: var(--mono); font-size: 1.2em; color: var(--amber); }
    @media (max-width: 760px) {
      :host { padding: 12px 4px; gap: 12px; }
    }
  `,
})
export class CaesarMachineComponent implements CipherMachineView<CaesarSetting, CaesarState, CaesarCatalog> {
  readonly message = input.required<CipherMachineMessage<CaesarSetting, CaesarState>>();
  readonly catalog = input.required<CaesarCatalog>();
  readonly locked = input.required<boolean>();
  readonly typing = input(true);
  readonly press = output<string>();
  readonly setStart = output<CaesarState>();

  protected readonly rows = ['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ'];
  protected readonly directions = DIRECTIONS;
  protected readonly step = computed(() => stepOf(this.message().key));
  protected readonly movement = computed(() => {
    const step = this.step();
    return step === 0 ? 'The alphabet stays where it is.' : `The alphabet moves on by ${step === 1 ? 'one' : step} before every letter.`;
  });

  protected change(change: Partial<CaesarState>): void {
    this.setStart.emit({ ...this.message().startState, ...change });
  }
}
