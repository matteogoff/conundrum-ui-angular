import { Component, ElementRef, computed, inject, input, output, signal } from '@angular/core';
import { QWERTZ, connect, plugged, unplug } from '../models/plug-pairs';

interface Point {
  x: number;
  y: number;
}

/** The board is drawn on a fixed grid, 100 wide per socket, so a cable's ends don't have to be measured. */
const HEIGHT = 400;
const CABLES = ['#ff6b6b', '#4cc9f0', '#ffb547', '#3ddc97', '#b07cff', '#f78fb3', '#7c9cff', '#f9f871', '#63cdda', '#e77f67', '#cf6a87', '#a3cb38', '#d1ccc0'];

/**
 * A board with a socket per letter: the plugboard (Steckerbrett), or the wiring side of the UKW-D. Drag from one
 * socket to another, or pick two, to connect them; pick a connected one to pull its cable out. A text field with the
 * pairs is the alternative for anyone who can't use it.
 */
@Component({
  selector: 'enigma-plugboard',
  host: {
    role: 'group',
    '[attr.aria-label]': 'label()',
    '[style.aspect-ratio]': "width() + ' / ' + height",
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
        [style.left.%]="(socket.x / width()) * 100"
        [style.top.%]="(socket.y / height) * 100"
        [style.--cable]="socket.color"
        [attr.aria-label]="socket.letter + (socket.plug ? ', plug ' + socket.plug : '') + (socket.partner ? ', connected to ' + socket.partner : ', free')"
        [attr.aria-pressed]="picked() === socket.letter"
        [disabled]="disabled()"
        (pointerdown)="grab($event, socket.letter)"
        (click)="pick(socket.letter)"
      >
        {{ socket.letter }}<i></i>
        @if (socket.plug) {
          <b>{{ socket.plug }}</b>
        }
      </button>
    }
    <svg [attr.viewBox]="viewBox()" aria-hidden="true">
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
    :host { display: block; position: relative; max-width: 640px; background: var(--well); border: 1px solid var(--line); border-radius: 12px; }
    button {
      position: absolute; transform: translate(-50%, -50%); width: 8%; padding: 2px 0 5px; display: flex; flex-direction: column;
      align-items: center; gap: 3px; font: 700 13px var(--mono); background: var(--panel-2); border-radius: 10px; touch-action: none;
    }
    i { width: 18px; height: 18px; border: 2px solid var(--faint); border-radius: 50%; background: #000; }
    b { position: absolute; top: -8px; right: -6px; padding: 0 4px; font-size: 9px; background: var(--text); color: var(--bg); border-radius: 5px; }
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
  /** The sockets, row by row. */
  readonly rows = input<readonly string[]>(QWERTZ);
  readonly label = input('Plugboard');
  /** Numbers the plugs by cable, 1a to 1b, as the Uhr needs them. */
  readonly numbered = input(false);
  readonly disabled = input(false);

  readonly pairsChange = output<string[]>();

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly height = HEIGHT;
  protected readonly width = computed(() => Math.max(...this.rows().map((row) => row.length)) * 100);
  protected readonly viewBox = computed(() => `0 0 ${this.width()} ${HEIGHT}`);
  private readonly places = computed(() =>
    this.rows().flatMap((row, r) =>
      [...row].map((letter, c) => ({ letter, x: (c + 0.5) * 100 + (this.width() - row.length * 100) / 2, y: 65 + r * 110 })),
    ),
  );
  /** Where a cable goes in, below the letter. */
  private readonly holes = computed(() => new Map<string, Point>(this.places().map(({ letter, x, y }) => [letter, { x, y: y + 12 }])));

  /** The socket picked first, waiting for a second. */
  protected readonly picked = signal<string | null>(null);
  /** The socket a drag started at, and where it is now. */
  protected readonly from = signal<string | null>(null);
  private readonly pointer = signal<Point | null>(null);

  protected readonly cables = computed(() =>
    plugged(this.pairs()).flatMap(({ pair, index }) => {
      const a = this.holes().get(pair[0]);
      const b = this.holes().get(pair[1]);
      // While someone types, a pair can have a letter without a socket.
      return a && b ? [{ pair, index, color: CABLES[index % CABLES.length], path: cablePath(a, b) }] : [];
    }),
  );

  protected readonly sockets = computed(() =>
    this.places().map((socket) => {
      const cable = this.cables().find(({ pair }) => pair.includes(socket.letter));
      const plug = cable && this.numbered() ? `${cable.index + 1}${cable.pair[0] === socket.letter ? 'a' : 'b'}` : undefined;
      return { ...socket, plug, color: cable?.color, partner: cable?.pair.replace(socket.letter, '') };
    }),
  );

  protected readonly loose = computed(() => {
    const from = this.holes().get(this.from() ?? '');
    const pointer = this.pointer();
    return from && pointer ? cablePath(from, pointer) : null;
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
      const scale = this.width() / board.width;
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

/** A cable hangs lower the further it reaches. */
function cablePath(a: Point, b: Point): string {
  const sag = 40 + Math.abs(b.x - a.x) * 0.16 + Math.abs(b.y - a.y) * 0.2;
  return `M${a.x},${a.y} C${a.x},${a.y + sag} ${b.x},${b.y + sag} ${b.x},${b.y}`;
}
