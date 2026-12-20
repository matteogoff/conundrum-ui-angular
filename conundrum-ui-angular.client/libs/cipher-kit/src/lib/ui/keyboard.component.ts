import { Component, computed, input, output, signal } from '@angular/core';

/** Elements that take typing themselves, so the machine mustn't. */
const TAKES_TYPING = 'input, textarea, select, [contenteditable], [role="spinbutton"]';

/** Whether a key press is for the machine: not a shortcut, not handled already, and not typed into a field. */
export function isForMachine(event: KeyboardEvent): boolean {
  const taken = event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey;
  return !taken && !(event.target instanceof Element && event.target.closest(TAKES_TYPING));
}

/**
 * Sizes a board of round keys in rows. The board is as wide as its parent, and `--key-fit` is the width of one key:
 * `--key`, or less where `--key-cols` of them wouldn't fit across. A board that uses these styles with the keyboard's
 * `--key-cols` lines up with it key for key, at any width.
 */
export const KEY_BOARD_STYLES = `
  :host {
    container-type: inline-size; width: 100%;
    --key-fit: min(var(--key), (100cqw - (var(--key-cols) - 1) * var(--key-gap)) / var(--key-cols));
  }
`;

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
    '[style.--key-cols]': 'columns()',
    '(document:keydown)': 'onKeyDown($event)',
    '(document:keyup)': 'onKeyUp($event)',
    '(document:pointerup)': 'up()',
    '(document:pointercancel)': 'up()',
    '(window:blur)': 'up()',
  },
  template: `
    @for (row of keys(); track $index) {
      <div class="row" [class.wraps]="row.length > columns()">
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
  styles: [
    KEY_BOARD_STYLES,
    `
    :host, .row { display: flex; gap: var(--key-gap); align-items: center; }
    :host { flex-direction: column; }
    .wraps { flex-wrap: wrap; justify-content: center; }
    button {
      width: var(--key-fit); height: var(--key-fit); padding: 0; border-radius: 50%;
      font: 700 clamp(13px, calc(var(--key-fit) * 0.36), 16px) var(--mono);
      background: var(--panel-3); border: 1px solid var(--line); border-bottom: 4px solid var(--well);
      touch-action: manipulation; transition: transform 0.05s;
    }
    button.down { transform: translateY(3px); border-bottom-width: 1px; background: var(--accent); color: var(--on-accent); }
  `,
  ],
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
  /** The keys in the machine's longest row, which is what the keys are sized to fit. A longer row of extras wraps. */
  protected readonly columns = computed(() => Math.max(1, ...this.rows().map((row) => new Set(row).size)));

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
