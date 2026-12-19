import { Component, input, output } from '@angular/core';

export interface SegmentOption<T extends string = string> {
  readonly value: T;
  readonly name: string;
}

/** A row of buttons of which one is on, for choosing between a few options. */
@Component({
  selector: 'cipher-segmented',
  host: { role: 'group', '[attr.aria-label]': 'label()' },
  template: `
    @for (option of options(); track option.value) {
      <button
        type="button"
        [attr.aria-pressed]="option.value === value()"
        [disabled]="disabled()"
        (click)="option.value !== value() && valueChange.emit(option.value)"
      >
        {{ option.name }}
      </button>
    }
  `,
  styles: `
    :host { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; }
    button { padding: 3px 10px; font-size: 12px; background: transparent; border-color: transparent; color: var(--muted); }
    button[aria-pressed='true'] { background: var(--panel-3); color: var(--text); border-color: var(--line); }
  `,
})
export class SegmentedComponent<T extends string = string> {
  readonly options = input.required<readonly SegmentOption<T>[]>();
  readonly value = input.required<T>();
  /** What is being chosen, for screen readers. */
  readonly label = input.required<string>();
  readonly disabled = input(false);

  readonly valueChange = output<T>();
}
