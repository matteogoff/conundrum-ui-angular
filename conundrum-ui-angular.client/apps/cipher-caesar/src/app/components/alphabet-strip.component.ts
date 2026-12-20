import { Component, computed, input } from '@angular/core';
import { ALPHABET } from '@conundrum/cipher-kit';

/** The alphabet over the setting's map, pair by pair: the map as it is before any shift. */
@Component({
  selector: 'caesar-alphabet-strip',
  template: `
    <div class="strip" role="img" [attr.aria-label]="label()">
      @for (cell of cells(); track cell.letter) {
        <span [class.current]="cell.letter === current()" [class.wrong]="cell.wrong">
          <small>{{ cell.letter }}</small>{{ cell.mapped || '·' }}
        </span>
      }
    </div>
    <p>
      @if (step() === 0) {
        Encrypting turns A into the marked pair's lower letter, B into the next one, and so on.
      } @else {
        The mark moves on first. Encrypting then turns A into the marked pair's lower letter, B into the next one, and so on.
      }
    </p>
  `,
  styles: `
    :host { display: block; width: 100%; }
    .strip { display: grid; grid-template-columns: repeat(26, minmax(0, 1fr)); gap: 3px; }
    p { margin: 6px 0 0; font-size: 12px; color: var(--muted); }
    span { display: flex; flex-direction: column; align-items: center; padding: 3px 0 4px; font: 700 13px/1.25 var(--mono); background: var(--panel-2); border: 1px solid var(--line); border-radius: 6px; }
    small { font-size: 10px; font-weight: 400; color: var(--faint); }
    .wrong { color: var(--err); border-color: var(--err); }
    .current { border-color: var(--cyan); box-shadow: inset 0 0 0 1px var(--cyan); }
    .current small { color: var(--cyan); font-weight: 700; }
    @media (max-width: 760px) { .strip { grid-template-columns: repeat(13, minmax(0, 1fr)); } }
  `,
})
export class AlphabetStripComponent {
  readonly map = input.required<string>();
  /** The letter to point out, such as the machine's position. */
  readonly current = input<string>();
  /** How far the position moves on before each letter. */
  readonly step = input.required<number>();

  protected readonly cells = computed(() => {
    const map = this.map();
    return [...ALPHABET].map((letter, i) => {
      const mapped = map[i] ?? '';
      return { letter, mapped, wrong: mapped !== '' && (!ALPHABET.includes(mapped) || map.split(mapped).length > 2) };
    });
  });

  protected readonly label = computed(() => `The map of A to Z before any shift: ${this.map()}`);
}
