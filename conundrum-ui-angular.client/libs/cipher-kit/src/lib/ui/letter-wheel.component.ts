import { Component, computed, input, output } from '@angular/core';
import { ALPHABET, letterAt, ringNumber } from './alphabet';

/** How far a drag has to go to turn the wheel by one letter, in pixels. */
const DRAG_STEP = 18;

/**
 * A thumbwheel with the letters A-Z. Turn it with the arrow keys, by typing a letter, by scrolling or dragging it, or
 * with its buttons. It only reports turns; the parent decides whether {@link value} follows.
 */
@Component({
  selector: 'cipher-letter-wheel',
  host: {
    role: 'spinbutton',
    '[class.large]': 'large()',
    '[class.disabled]': 'disabled()',
    '[attr.tabindex]': 'disabled() ? -1 : 0',
    '[attr.aria-label]': 'label()',
    '[attr.aria-disabled]': 'disabled()',
    'aria-valuemin': '1',
    'aria-valuemax': '26',
    '[attr.aria-valuenow]': 'index() + 1',
    '[attr.aria-valuetext]': 'show(0)',
    '(keydown)': 'onKey($event)',
    '(wheel)': 'onScroll($event)',
  },
  template: `
    <button type="button" tabindex="-1" aria-hidden="true" [disabled]="disabled()" (click)="turn(1)">▲</button>
    <div
      class="window"
      aria-hidden="true"
      (pointerdown)="startDrag($event)"
      (pointermove)="drag($event)"
      (pointerup)="endDrag()"
      (pointercancel)="endDrag()"
    >
      <span>{{ show(-1) }}</span>
      <strong>{{ show(0) }}</strong>
      <span>{{ show(1) }}</span>
    </div>
    <button type="button" tabindex="-1" aria-hidden="true" [disabled]="disabled()" (click)="turn(-1)">▼</button>
    @if (caption()) {
      <small aria-hidden="true">{{ caption() }}</small>
    }
  `,
  styles: `
    :host { display: inline-flex; flex-direction: column; align-items: center; gap: 3px; padding: 2px; border-radius: 10px; }
    :host(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 1px; }
    button { width: 34px; height: 20px; padding: 0; font-size: 10px; line-height: 1; border-radius: 6px; background: var(--panel-2); color: var(--muted); }
    .window {
      width: 52px; height: 76px; display: flex; flex-direction: column; align-items: center; justify-content: center;
      overflow: hidden; border: 1px solid var(--line); border-radius: 10px; cursor: ns-resize; user-select: none;
      touch-action: none; background: var(--wheel-window); font-family: var(--mono);
    }
    :host(.disabled) .window { cursor: default; }
    .window span { font-size: 12px; line-height: 1.5; color: var(--faint); }
    .window strong { width: 100%; text-align: center; font-size: 22px; line-height: 1.2; border-block: 1px solid var(--line); background: var(--well); }
    small { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.08em; }
    :host(.large) .window { width: 72px; height: 110px; border-radius: 14px; }
    :host(.large) .window strong { font-size: 36px; color: var(--amber); }
    :host(.large) .window span { font-size: 15px; }
    :host(.large) button { width: 50px; height: 24px; }
    @media (max-width: 760px) {
      :host(.large) .window { width: 52px; height: 84px; }
      :host(.large) .window strong { font-size: 28px; }
      :host(.large) button { width: 40px; height: 20px; }
    }
  `,
})
export class LetterWheelComponent {
  /** The letter in the window. */
  readonly value = input.required<string>();
  /** What the wheel is, for screen readers, e.g. "Left rotor start". */
  readonly label = input.required<string>();
  /** A short word under the wheel. */
  readonly caption = input<string>();
  /** Shows 01-26 instead of A-Z. */
  readonly numbers = input(false);
  readonly large = input(false);
  readonly disabled = input(false);

  readonly valueChange = output<string>();

  protected readonly index = computed(() => ALPHABET.indexOf(this.value()));

  private dragFrom: number | null = null;

  protected show(offset: number): string {
    const letter = letterAt(this.index() + offset);
    return this.numbers() ? ringNumber(ALPHABET.indexOf(letter)) : letter;
  }

  protected turn(steps: number): void {
    this.set(letterAt(this.index() + steps));
  }

  protected onKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const letter = event.key.toUpperCase();
    if (event.key === 'ArrowUp') {
      this.turn(1);
    } else if (event.key === 'ArrowDown') {
      this.turn(-1);
    } else if (event.key === 'Home') {
      this.set('A');
    } else if (event.key === 'End') {
      this.set('Z');
    } else if (letter.length === 1 && ALPHABET.includes(letter)) {
      this.set(letter);
    } else {
      return;
    }
    event.preventDefault();
  }

  protected onScroll(event: WheelEvent): void {
    if (this.disabled() || event.deltaY === 0) {
      return;
    }
    event.preventDefault();
    this.turn(event.deltaY < 0 ? 1 : -1);
  }

  protected startDrag(event: PointerEvent): void {
    this.dragFrom = event.clientY;
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  protected drag(event: PointerEvent): void {
    if (this.dragFrom === null) {
      return;
    }
    const steps = Math.trunc((this.dragFrom - event.clientY) / DRAG_STEP);
    if (steps !== 0) {
      this.dragFrom -= steps * DRAG_STEP;
      this.turn(steps);
    }
  }

  protected endDrag(): void {
    this.dragFrom = null;
  }

  private set(letter: string): void {
    if (!this.disabled() && letter !== this.value()) {
      this.valueChange.emit(letter);
    }
  }
}
