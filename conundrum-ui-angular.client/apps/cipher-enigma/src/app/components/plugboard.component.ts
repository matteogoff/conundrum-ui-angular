import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { QWERTZ, connect, plugged, unplug } from '../models/plug-pairs';

interface Point {
  x: number;
  y: number;
}

/** The board is drawn on a fixed grid, so a cable's ends don't have to be measured. */
const WIDTH = 900;
const HEIGHT = 400;
const CABLES = ['#ff6b6b', '#4cc9f0', '#ffb547', '#3ddc97', '#b07cff', '#f78fb3', '#7c9cff', '#f9f871', '#63cdda', '#e77f67', '#cf6a87', '#a3cb38', '#d1ccc0'];

const SOCKETS = QWERTZ.flatMap((row, r) =>
  [...row].map((letter, c) => ({ letter, x: (c + 0.5 + (9 - row.length) / 2) * 100, y: 65 + r * 110 })),
);
const HOLES = new Map<string, Point>(SOCKETS.map(({ letter, x, y }) => [letter, { x, y: y + 12 }]));

/**
 * The plugboard (Steckerbrett). Drag from one socket to another, or pick two, to connect them; pick a connected one to
 * pull its cable out. A text field with the pairs is the alternative for anyone who can't use it.
 */
@Component({
  selector: 'enigma-plugboard',
  host: {
    role: 'group',
    'aria-label': 'Plugboard',
    '(document:pointermove)': 'dragTo($event)',
    '(document:pointerup)': 'drop($event)',
    '(document:pointercancel)': 'from.set(null)',
  },
  template: `
    @for (socket of sockets(); track socket.letter) {
      <button
        type="button"
        [attr.data-socket]="socket.letter"
        [class.plugged]="socket.partner"
        [class.picked]="picked() === socket.letter"
        [style.left.%]="socket.x / 9"
        [style.top.%]="socket.y / 4"
        [style.--cable]="socket.color"
        [attr.aria-label]="socket.partner ? socket.letter + ', connected to ' + socket.partner : socket.letter + ', free'"
        [attr.aria-pressed]="picked() === socket.letter"
        [disabled]="disabled()"
        (pointerdown)="grab($event, socket.letter)"
        (click)="pick(socket.letter)"
      >
        {{ socket.letter }}<i></i>
      </button>
    }
    <svg [attr.viewBox]="viewBox" aria-hidden="true">
      @for (cable of cables(); track cable.pair) {
        <path class="shadow" [attr.d]="cable.path" />
        <path [attr.d]="cable.path" [attr.stroke]="cable.color" />
      }
      @if (loose(); as path) {
        <path class="loose" [attr.d]="path" />
      }
    </svg>
  `,
  styles: `
    :host { display: block; position: relative; aspect-ratio: 900 / 400; max-width: 640px; background: var(--well); border: 1px solid var(--line); border-radius: 12px; }
    button {
      position: absolute; transform: translate(-50%, -50%); width: 8%; padding: 2px 0 5px; display: flex; flex-direction: column;
      align-items: center; gap: 3px; font: 700 13px var(--mono); background: var(--panel-2); border-radius: 10px; touch-action: none;
    }
    i { width: 18px; height: 18px; border: 2px solid var(--faint); border-radius: 50%; background: #000; }
    .plugged, .plugged i { border-color: var(--cable); }
    .plugged i { background: var(--cable); }
    .picked { border-color: var(--amber); box-shadow: 0 0 0 3px var(--amber-glow); }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
    path { fill: none; stroke-width: 6; stroke-linecap: round; opacity: 0.72; }
    .shadow { stroke: #000; stroke-width: 12; opacity: 0.35; }
    .loose { stroke: var(--amber); stroke-dasharray: 10 10; }
    @media (max-width: 760px) {
      button { font-size: 11px; border-radius: 6px; gap: 1px; padding-bottom: 2px; }
      i { width: 11px; height: 11px; }
    }
  `,
})
export class PlugboardComponent {
  /** The connected letters, e.g. `["AB", "CD"]`. */
  readonly pairs = input.required<readonly string[]>();
  readonly max = input(13);
  readonly disabled = input(false);

  readonly pairsChange = output<string[]>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  /** The socket picked first, waiting for a second. */
  protected readonly picked = signal<string | null>(null);
  /** The socket a drag started at, and where it is now. */
  protected readonly from = signal<string | null>(null);
  private readonly pointer = signal<Point | null>(null);

  protected readonly cables = computed(() =>
    plugged(this.pairs()).map(({ pair, index }) => ({
      pair,
      color: CABLES[index % CABLES.length],
      path: cablePath(holeOf(pair[0]), holeOf(pair[1])),
    })),
  );

  protected readonly sockets = computed(() =>
    SOCKETS.map((socket) => {
      const cable = this.cables().find(({ pair }) => pair.includes(socket.letter));
      return { ...socket, color: cable?.color, partner: cable?.pair.replace(socket.letter, '') };
    }),
  );

  protected readonly loose = computed(() => {
    const from = this.from();
    const pointer = this.pointer();
    return from && pointer ? cablePath(holeOf(from), pointer) : null;
  });

  protected grab(event: PointerEvent, letter: string): void {
    // A touch captures the pointer, which would hide the socket it's dropped on.
    const socket = event.currentTarget as HTMLElement;
    if (socket.hasPointerCapture?.(event.pointerId)) {
      socket.releasePointerCapture(event.pointerId);
    }
    this.from.set(letter);
    this.pointer.set(null);
  }

  protected dragTo(event: PointerEvent): void {
    if (this.from()) {
      const board = this.element.nativeElement.getBoundingClientRect();
      const scale = WIDTH / board.width;
      this.pointer.set({ x: (event.clientX - board.left) * scale, y: (event.clientY - board.top) * scale });
    }
  }

  /** Ends a drag. Letting go on the socket it started from isn't one: the click that follows picks that socket. */
  protected drop(event: PointerEvent): void {
    const from = this.from();
    this.from.set(null);
    if (!from) {
      return;
    }
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-socket]');
    const to = target && this.element.nativeElement.contains(target) ? target.getAttribute('data-socket') : null;
    if (to && to !== from) {
      this.join(from, to);
    }
  }

  protected pick(letter: string): void {
    const first = this.picked();
    if (this.cables().some(({ pair }) => pair.includes(letter))) {
      this.picked.set(null);
      this.pairsChange.emit(unplug(this.pairs(), letter));
    } else if (first && first !== letter) {
      this.join(first, letter);
    } else {
      this.picked.set(first ? null : letter);
    }
  }

  private join(a: string, b: string): void {
    this.picked.set(null);
    const pairs = connect(this.pairs(), a, b, this.max());
    if (pairs !== this.pairs()) {
      this.pairsChange.emit([...pairs]);
    }
  }
}

function holeOf(letter: string): Point {
  return HOLES.get(letter) as Point;
}

/** A cable hangs lower the further it reaches. */
function cablePath(a: Point, b: Point): string {
  const sag = 40 + Math.abs(b.x - a.x) * 0.16 + Math.abs(b.y - a.y) * 0.2;
  return `M${a.x},${a.y} C${a.x},${a.y + sag} ${b.x},${b.y + sag} ${b.x},${b.y}`;
}
