import { Component, effect, input, signal } from '@angular/core';

/**
 * A part of a form that stays closed until it is wanted (D-10). Closed, it says what is inside: the default in plain
 * words, or whatever has been set. It opens itself when something inside is wrong, and never closes by itself.
 *
 * It is the browser's own disclosure control, so it works from the keyboard and find-in-page opens it.
 */
@Component({
  selector: 'cipher-section',
  template: `
    <details [open]="open()" (toggle)="open.set($any($event.target).open)">
      <summary>
        <b>{{ heading() }}</b>
        @if (problem()) {
          <span class="problem">{{ problem() }}</span>
        } @else {
          <span [class.changed]="changed()">{{ summary() }}</span>
        }
      </summary>
      <div class="inside"><ng-content /></div>
    </details>
  `,
  styles: `
    :host { display: block; }
    details { background: var(--panel); border: 1px solid var(--line); border-radius: 10px; }
    summary { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; min-height: 44px; padding: 8px 12px; border-radius: 10px; cursor: pointer; list-style: none; }
    summary::-webkit-details-marker { display: none; }
    summary::before { content: '▸'; width: 10px; color: var(--muted); }
    details[open] > summary::before { content: '▾'; }
    b { font-weight: 600; }
    span { font-size: 12px; color: var(--muted); overflow-wrap: anywhere; }
    .changed { color: var(--amber); }
    .problem { color: var(--err); }
    .inside { display: flex; flex-direction: column; gap: 12px; padding: 12px; border-top: 1px solid var(--line); }
  `,
})
export class SectionComponent {
  readonly heading = input.required<string>();
  /** What the section holds, in a few words. Shown beside the heading. */
  readonly summary = input('');
  /** Whether {@link summary} names something that isn't the default. */
  readonly changed = input(false);
  /** A short form of what is wrong inside, or empty. While it is set the section is open. */
  readonly problem = input('');

  /** Follows the control, so that the user's own opening and closing is never undone. */
  protected readonly open = signal(false);

  constructor() {
    effect(() => {
      if (this.problem()) {
        this.open.set(true);
      }
    });
  }
}
