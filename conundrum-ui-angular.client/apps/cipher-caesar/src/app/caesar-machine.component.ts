import { Component, input, output } from '@angular/core';
import { CipherDirection, CipherMachineMessage, CipherMachineView, KeyboardComponent, LetterWheelComponent } from '@conundrum/cipher-kit';
import { AlphabetStripComponent } from './components/alphabet-strip.component';
import { CaesarCatalog, CaesarSetting, CaesarState } from './models/caesar';

/** The Caesar machine: its position, which way it runs, the alphabet and the keys. */
@Component({
  selector: 'caesar-machine',
  imports: [AlphabetStripComponent, KeyboardComponent, LetterWheelComponent],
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
      <div class="directions" role="group" aria-label="Direction">
        @for (d of directions; track d.value) {
          <button
            type="button"
            [attr.aria-pressed]="message().state.direction === d.value"
            [disabled]="locked()"
            (click)="change({ direction: d.value })"
          >
            {{ d.name }}
          </button>
        }
      </div>
    </div>

    <caesar-alphabet-strip [map]="message().key.map" [current]="message().state.position" />

    <p aria-live="polite">
      @if (message().lastStep; as step) {
        <b>{{ step.input }}</b> became <b>{{ step.output }}</b>
      } @else {
        The alphabet moves on by one before every letter.
      }
    </p>
    <cipher-keyboard [rows]="rows" [extra]="message().key.bypassCharacters" (press)="press.emit($event)" />
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 22px 16px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); }
    .windows { display: flex; align-items: center; gap: 24px; padding: 14px 20px; background: var(--well); border: 1px solid var(--line); border-radius: 16px; }
    .directions { display: flex; flex-direction: column; gap: 4px; }
    .directions button { background: transparent; color: var(--muted); }
    .directions button[aria-pressed='true'] { background: var(--panel-3); color: var(--text); border-color: var(--cyan); }
    p { margin: 0; color: var(--muted); }
    b { font-family: var(--mono); font-size: 1.2em; color: var(--amber); }
  `,
})
export class CaesarMachineComponent implements CipherMachineView<CaesarSetting, CaesarState, CaesarCatalog> {
  readonly message = input.required<CipherMachineMessage<CaesarSetting, CaesarState>>();
  readonly catalog = input.required<CaesarCatalog>();
  readonly locked = input.required<boolean>();
  readonly press = output<string>();
  readonly setStart = output<CaesarState>();

  protected readonly rows = ['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ'];
  protected readonly directions: { name: string; value: CipherDirection }[] = [
    { name: 'Encrypt', value: 'encrypt' },
    { name: 'Decrypt', value: 'decrypt' },
  ];

  protected change(change: Partial<CaesarState>): void {
    this.setStart.emit({ ...this.message().startState, ...change });
  }
}
