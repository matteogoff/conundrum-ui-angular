import { Component, computed, input, output } from '@angular/core';
import {
  CipherDirection,
  CipherMachineMessage,
  CipherMachineView,
  DIRECTIONS,
  KeyboardComponent,
  SegmentedComponent,
} from '@conundrum/cipher-kit';
import { UpcomingKeyComponent } from './components/upcoming-key.component';
import { VigenereCatalog, VigenereSetting, VigenereState } from './models/vigenere';

/** The Vigenère machine: the key still to come, which way it runs, and the keys. */
@Component({
  selector: 'vigenere-machine',
  imports: [KeyboardComponent, SegmentedComponent, UpcomingKeyComponent],
  template: `
    @if (variant()?.reciprocal) {
      <p>{{ variant()?.name }} encrypts and decrypts the same way.</p>
    } @else {
      <cipher-segmented
        label="Direction"
        [options]="directions"
        [value]="message().state.direction"
        [disabled]="locked()"
        (valueChange)="turn($event)"
      />
    }

    <vigenere-upcoming-key [value]="message().state.upcomingKey" />
    @if (message().key.alphabet; as alphabet) {
      <p>
        Alphabet <span class="alphabet">{{ alphabet }}</span>
      </p>
    }

    @if (typing()) {
      <p>
        @if (message().lastStep; as step) {
          <b>{{ step.input }}</b> became <b>{{ step.output }}</b>
        } @else {
          {{ variant()?.description }}
        }
      </p>
      <cipher-keyboard [rows]="rows" [extra]="message().key.bypassCharacters" (press)="press.emit($event)" />
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 20px; padding: 22px 16px; background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); }
    p { margin: 0; color: var(--muted); text-align: center; }
    b { font-family: var(--mono); font-size: 1.2em; color: var(--amber); }
    .alphabet { font-family: var(--mono); letter-spacing: 0.12em; color: var(--text); overflow-wrap: anywhere; }
    @media (max-width: 760px) {
      :host { padding: 12px 4px; gap: 12px; }
    }
  `,
})
export class VigenereMachineComponent implements CipherMachineView<VigenereSetting, VigenereState, VigenereCatalog> {
  readonly message = input.required<CipherMachineMessage<VigenereSetting, VigenereState>>();
  readonly catalog = input.required<VigenereCatalog>();
  readonly locked = input.required<boolean>();
  readonly typing = input(true);
  readonly press = output<string>();
  readonly setStart = output<VigenereState>();

  protected readonly rows = ['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ'];
  protected readonly directions = DIRECTIONS;
  protected readonly variant = computed(() => this.catalog().variants.find(({ id }) => id === this.message().key.variant));

  protected turn(direction: CipherDirection): void {
    this.setStart.emit({ ...this.message().startState, direction });
  }
}
