import { Component, computed, input } from '@angular/core';
import { ALPHABET } from '@conundrum/cipher-kit';

/** The alphabet over the setting's map, pair by pair. */
@Component({
  selector: 'caesar-alphabet-strip',
  host: { role: 'img', '[attr.aria-label]': 'label()' },
  template: `
    @for (cell of cells(); track cell.letter) {
      <span [class.current]="cell.letter === current()" [class.wrong]="cell.wrong">
        <small>{{ cell.letter }}</small>{{ cell.mapped || '·' }}
      </span>
    }
  `,
  styles: `
    :host { display: grid; grid-template-columns: repeat(26, minmax(0, 1fr)); gap: 3px; width: 100%; }
    span { display: flex; flex-direction: column; align-items: center; padding: 3px 0 4px; font: 700 13px/1.25 var(--mono); background: var(--panel-2); border: 1px solid var(--line); border-radius: 6px; }
    small { font-size: 10px; font-weight: 400; color: var(--faint); }
    .wrong { color: var(--err); border-color: var(--err); }
    .current { border-color: var(--cyan); box-shadow: inset 0 0 0 1px var(--cyan); }
    .current small { color: var(--cyan); font-weight: 700; }
    @media (max-width: 760px) { :host { grid-template-columns: repeat(13, minmax(0, 1fr)); } }
  `,
})
export class AlphabetStripComponent {
  readonly map = input.required<string>();
  /** The letter to point out, such as the machine's position. */
  readonly current = input<string>();

  protected readonly cells = computed(() => {
    const map = this.map();
    return [...ALPHABET].map((letter, i) => {
      const mapped = map[i] ?? '';
      return { letter, mapped, wrong: mapped !== '' && (!ALPHABET.includes(mapped) || map.split(mapped).length > 2) };
    });
  });

  protected readonly label = computed(() => `A to Z becomes ${this.map()}`);
}
