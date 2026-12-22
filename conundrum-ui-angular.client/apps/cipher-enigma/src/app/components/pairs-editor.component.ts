import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { keptText } from '@conundrum/cipher-kit';
import { QWERTZ, parsePairs, randomPairs } from '../models/plug-pairs';

/**
 * Connects letters in pairs, as text: the plugboard, and the wiring of the UKW-D. `enigma-plugboard` shows the same
 * pairs as cables on a board.
 */
@Component({
  selector: 'enigma-pairs-editor',
  imports: [FormsModule],
  template: `
    <label>
      @if (!headed()) {
        {{ field() }}
      }
      <input
        placeholder="AB CD EF"
        autocomplete="off"
        spellcheck="false"
        [attr.aria-label]="headed() ? field() : null"
        [ngModel]="text()"
        (ngModelChange)="type($event)"
      />
    </label>
    <div class="top">
      <span class="count">{{ pairs().length }} / {{ max() }} cables</span>
      <button type="button" (click)="shuffle()">Random {{ random() }}</button>
      <button type="button" [disabled]="!pairs().length" (click)="pairsChange.emit([])">Clear</button>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 8px; }
    .top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .top button { padding: 3px 10px; font-size: 12px; }
    .count { margin-right: auto; font-family: var(--mono); font-size: 12px; color: var(--muted); }
    label { display: flex; flex-direction: column; gap: 4px; color: var(--muted); }
    input { font-family: var(--mono); letter-spacing: 0.04em; color: var(--text); text-transform: uppercase; }
    input::placeholder { text-transform: none; }
  `,
})
export class PairsEditorComponent {
  readonly pairs = input.required<readonly string[]>();
  /** What the text field is called. */
  readonly field = input.required<string>();
  /** Whether a heading above the field already says what it is. The field then keeps its name for screen readers only. */
  readonly headed = input(false);
  /** The letters that can be connected, row by row as on the board. */
  readonly rows = input<readonly string[]>(QWERTZ);
  /** The most cables that fit. */
  readonly max = input(13);
  /** How many cables "Random" plugs in. */
  readonly random = input(10);

  readonly pairsChange = output<string[]>();

  private readonly letters = computed(() => this.rows().join(''));
  protected readonly text = keptText(
    () => this.pairs().join(' '),
    (text) => parsePairs(text).join(' '),
  );

  protected type(text: string): void {
    this.text.set(text);
    this.pairsChange.emit(parsePairs(text));
  }

  protected shuffle(): void {
    this.pairsChange.emit(randomPairs(this.letters(), this.random()));
  }
}
