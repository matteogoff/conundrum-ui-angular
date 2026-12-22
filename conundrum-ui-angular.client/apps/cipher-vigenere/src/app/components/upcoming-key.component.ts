import { Component, computed, input } from '@angular/core';

/** The letters of the key in the order they will be used, with the next one marked. */
@Component({
  selector: 'vigenere-upcoming-key',
  template: `
    <div class="strip" role="img" [attr.aria-label]="label()">
      @for (letter of letters(); track $index) {
        <span [class.next]="$first">{{ letter }}</span>
      }
    </div>
    <p>Upcoming key. The marked letter changes the next letter you type.</p>
  `,
  styles: `
    :host { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; }
    .strip { display: flex; flex-wrap: wrap; justify-content: center; gap: 3px; }
    span { min-width: 28px; padding: 4px 0; text-align: center; font: 700 15px/1.25 var(--mono); background: var(--panel-2); border: 1px solid var(--line); border-radius: 6px; }
    .next { color: var(--amber); border-color: var(--cyan); box-shadow: inset 0 0 0 1px var(--cyan); }
    p { margin: 0; font-size: 12px; color: var(--muted); text-align: center; }
  `,
})
export class UpcomingKeyComponent {
  readonly value = input.required<string>();

  protected readonly letters = computed(() => [...this.value()]);
  protected readonly label = computed(() => `Upcoming key: ${this.letters().join(' ')}`);
}
