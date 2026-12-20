import { Component, input } from '@angular/core';
import { KEY_BOARD_STYLES } from '@conundrum/cipher-kit';
import { QWERTZ } from '../models/plug-pairs';

/**
 * The lamps, each over its key at any width. One is lit while its key is held. The tape has the same letters for a
 * screen reader.
 */
@Component({
  selector: 'enigma-lampboard',
  host: { 'aria-hidden': 'true', '[style.--key-cols]': 'columns' },
  template: `
    @for (row of rows; track row) {
      <div>
        @for (letter of row; track letter) {
          <span [class.lit]="letter === lit()">{{ letter }}</span>
        }
      </div>
    }
  `,
  styles: [
    KEY_BOARD_STYLES,
    `
    :host, div { display: flex; align-items: center; gap: var(--key-gap); }
    :host { flex-direction: column; --lamp: calc(var(--key-fit) * 0.92); }
    div { gap: calc(var(--key-gap) + var(--key-fit) - var(--lamp)); }
    span {
      width: var(--lamp); height: var(--lamp); display: grid; place-items: center; border-radius: 50%;
      font: 700 14px var(--mono); color: var(--faint); background: var(--panel-2); border: 1px solid var(--line);
      transition: background 0.08s, box-shadow 0.08s;
    }
    .lit { color: var(--on-amber); background: var(--amber); border-color: var(--amber); box-shadow: 0 0 26px var(--amber-glow); }
  `,
  ],
})
export class LampboardComponent {
  readonly lit = input<string | null>(null);

  protected readonly rows = QWERTZ.map((row) => [...row]);
  /** As many as the keyboard's longest row, so that the two are sized alike. */
  protected readonly columns = Math.max(...QWERTZ.map((row) => row.length));
}
