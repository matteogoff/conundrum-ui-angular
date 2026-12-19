import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { keptText } from '@conundrum/cipher-kit';
import { QWERTZ, parsePairs, randomPairs } from '../models/plug-pairs';
import { PlugboardComponent } from './plugboard.component';

/** Connects letters in pairs, as text or on a board: the plugboard, and the wiring of the UKW-D. */
@Component({
  selector: 'enigma-pairs-editor',
  imports: [FormsModule, PlugboardComponent],
  template: `
    <div class="top">
      <span class="count">{{ pairs().length }} / {{ max() }} cables</span>
      <button type="button" (click)="shuffle()">Random {{ random() }}</button>
      <button type="button" [disabled]="!pairs().length" (click)="pairsChange.emit([])">Clear</button>
    </div>
    <ng-content />
    <label>
      {{ field() }}
      <input placeholder="AB CD EF" autocomplete="off" spellcheck="false" [ngModel]="text()" (ngModelChange)="type($event)" />
    </label>
    <enigma-plugboard [label]="board()" [rows]="rows()" [numbered]="numbered()" [pairs]="pairs()" [max]="max()" (pairsChange)="pairsChange.emit($event)" />
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 12px; }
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
  /** The label of the text field. */
  readonly field = input.required<string>();
  /** What the board is called, for screen readers. */
  readonly board = input.required<string>();
  readonly rows = input<readonly string[]>(QWERTZ);
  /** The most cables that fit. */
  readonly max = input(13);
  /** How many cables "Random" plugs in. */
  readonly random = input(10);
  /** Numbers the plugs, where the order of the cables matters. */
  readonly numbered = input(false);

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
