import { Component, computed, input, output, signal } from '@angular/core';

/** Elements that take typing themselves, so the machine mustn't. */
const TAKES_TYPING = 'input, textarea, select, [contenteditable], [role="spinbutton"]';

/** Whether a key press is for the machine: not a shortcut, not handled already, and not typed into a field. */
export function isForMachine(event: KeyboardEvent): boolean {
  const taken = event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey;
  return !taken && !(event.target instanceof Element && event.target.closest(TAKES_TYPING));
}

/**
 * A machine's keys, for the pointer and the physical keyboard. One key is down at a time, as on the real machines:
 * `press` fires when it goes down and `release` when it comes up. Someone who types fast presses the next key before
 * letting go of the last, which lets go of the last here too.
 */
@Component({
  selector: 'cipher-keyboard',
  host: {
    role: 'group',
    'aria-label': 'Keyboard',
    '(document:keydown)': 'onKeyDown($event)',
    '(document:keyup)': 'onKeyUp($event)',
    '(document:pointerup)': 'up()',
    '(document:pointercancel)': 'up()',
    '(window:blur)': 'up()',
  },
  template: `
    @for (row of keys(); track $index) {
      <div class="row">
        @for (key of row; track key) {
          <button
            type="button"
            [class.down]="held() === key"
            [disabled]="disabled()"
            [attr.aria-label]="'Key ' + (key === ' ' ? 'space' : key)"
            (pointerdown)="down(key)"
            (click)="onClick($event, key)"
          >
            {{ key === ' ' ? '␣' : key }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host, .row { display: flex; gap: var(--key-gap); align-items: center; }
    :host { flex-direction: column; }
    button {
      width: var(--key); height: var(--key); padding: 0; border-radius: 50%; font: 700 16px var(--mono);
      background: var(--panel-3); border: 1px solid var(--line); border-bottom: 4px solid var(--well);
      touch-action: manipulation; transition: transform 0.05s;
    }
    button.down { transform: translateY(3px); border-bottom-width: 1px; background: var(--accent); color: var(--on-accent); }
    @media (max-width: 760px) { button { font-size: 13px; } }
  `,
})
export class KeyboardComponent {
  /** The letters, row by row, as laid out on the machine. */
  readonly rows = input.required<readonly string[]>();
  /** Further characters the machine accepts, such as a setting's bypass characters. They get a row of their own. */
  readonly extra = input('');
  readonly disabled = input(false);

  readonly press = output<string>();
  readonly release = output<void>();

  protected readonly held = signal<string | null>(null);
  protected readonly keys = computed(() => [...this.rows(), this.extra()].filter(Boolean).map((row) => [...new Set(row)]));

  protected down(key: string): void {
    if (!this.disabled() && this.held() === null) {
      this.held.set(key);
      this.press.emit(key);
    }
  }

  protected up(): void {
    if (this.held() !== null) {
      this.held.set(null);
      this.release.emit();
    }
  }

  /** A pointer's click has already been handled as a press. This is for one without a pointer: Enter, a screen reader. */
  protected onClick(event: MouseEvent, key: string): void {
    if (event.detail === 0) {
      this.down(key);
      this.up();
    }
  }

  protected onKeyDown(event: KeyboardEvent): void {
    if (!isForMachine(event)) {
      return;
    }
    const key = event.key.toUpperCase();
    if (this.keys().some((row) => row.includes(key))) {
      event.preventDefault(); // Space would scroll the page, or click the focused button
      if (!event.repeat) {
        this.up();
        this.down(key);
      }
    }
  }

  protected onKeyUp(event: KeyboardEvent): void {
    if (event.key.toUpperCase() === this.held()) {
      event.preventDefault();
      this.up();
    }
  }
}
