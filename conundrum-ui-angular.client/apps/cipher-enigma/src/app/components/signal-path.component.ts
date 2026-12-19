import { Component, computed, input } from '@angular/core';
import { ALPHABET } from '@conundrum/cipher-kit';
import { EnigmaKeyStep, SignalStage } from '../models/enigma-keys';
import { reflectorLabel } from '../models/key-sheet.pipe';

const COLUMN = 64;
const ROW = 12.5;
const TOP = 26;
const LEFT = 34;

/**
 * The way the current took through the machine for one key: in from the right, through every part to the reflector, and
 * back. It draws whatever stages the API reports, so it needs no knowledge of the model.
 */
@Component({
  selector: 'enigma-signal-path',
  template: `
    @if (diagram(); as d) {
      <svg [attr.viewBox]="'0 0 ' + d.width + ' ' + height" role="img" [attr.aria-label]="d.label">
        @for (part of d.parts; track $index) {
          <rect [attr.x]="part.x + 4" [attr.y]="top - 8" [attr.width]="column - 8" [attr.height]="bandHeight" rx="6" />
          <text class="part" [attr.x]="part.x + column / 2" y="12">{{ part.name }}</text>
        }
        @for (letter of letters; track letter.name) {
          <text
            class="letter"
            [class.key]="letter.name === d.key"
            [class.lamp]="letter.name === d.lamp"
            [attr.x]="d.width - 16"
            [attr.y]="letter.y"
          >{{ letter.name }}</text>
        }
        <polyline class="there" [attr.points]="d.there" />
        <polyline class="back" [attr.points]="d.back" />
      </svg>
      <ol>
        @for (stage of d.stages; track $index) {
          <li [class.back]="stage.returning"><small>{{ stage.name }}</small>{{ stage.letter }}</li>
        }
      </ol>
    } @else {
      <p>Press a key to trace the current through the machine.</p>
    }
  `,
  styles: `
    :host { display: block; }
    svg { display: block; width: 100%; max-width: 520px; }
    rect { fill: var(--panel-2); stroke: var(--line); }
    text { font: 10px var(--mono); }
    .part { fill: var(--muted); text-anchor: middle; }
    .letter { fill: var(--faint); text-anchor: middle; dominant-baseline: middle; }
    .key { fill: var(--amber); font-weight: 700; }
    .lamp { fill: var(--cyan); font-weight: 700; }
    polyline { fill: none; stroke-width: 2; stroke-linejoin: round; }
    .there { stroke: var(--amber); }
    polyline.back { stroke: var(--cyan); stroke-dasharray: 5 3; }
    ol { display: flex; flex-wrap: wrap; gap: 4px; margin: 10px 0 0; padding: 0; list-style: none; }
    li { display: flex; flex-direction: column; align-items: center; padding: 3px 6px; border: 1px solid var(--line); border-radius: 6px; background: var(--panel-2); font: 700 13px var(--mono); color: var(--amber); }
    li.back { color: var(--cyan); }
    small { font-size: 9.5px; font-weight: 400; color: var(--muted); }
    p { margin: 0; color: var(--muted); }
  `,
})
export class SignalPathComponent {
  /** The last key press. */
  readonly step = input<EnigmaKeyStep>();

  protected readonly column = COLUMN;
  protected readonly top = TOP;
  protected readonly bandHeight = 26 * ROW + 8;
  protected readonly height = TOP + 26 * ROW + 6;
  protected readonly letters = [...ALPHABET].map((name) => ({ name, y: yOf(name) }));

  protected readonly diagram = computed(() => {
    const step = this.step();
    if (!step?.path.length) {
      return null;
    }
    const there = step.path.filter((stage) => !stage.returning); // ends with the reflector
    const back = step.path.filter((stage) => stage.returning);
    const right = LEFT + there.length * COLUMN;
    /** The x of the gap between the parts: 0 is the key side, then one further left per part. */
    const gap = (passed: number) => right - passed * COLUMN;
    const point = (x: number, letter: string) => `${x},${yOf(letter)}`;

    const reflected = there[there.length - 1];
    const turn = point(LEFT + COLUMN / 2, reflected.letter);
    return {
      key: step.input,
      lamp: step.output,
      label: `${step.input} became ${step.output}`,
      width: right + 32,
      parts: there.map((stage, i) => ({ name: nameOf(stage), x: gap(i + 1) })),
      there: [point(gap(0), step.input), ...there.slice(0, -1).map((stage, i) => point(gap(i + 1), stage.letter)), turn].join(' '),
      back: [turn, point(gap(there.length - 1), reflected.letter), ...back.map((stage, i) => point(gap(back.length - 1 - i), stage.letter))].join(' '),
      stages: [
        { name: 'Key', letter: step.input, returning: false },
        ...step.path.map((stage) => ({ ...stage, name: nameOf(stage) })),
        { name: 'Lamp', letter: step.output, returning: true },
      ],
    };
  });
}

function yOf(letter: string): number {
  return TOP + ALPHABET.indexOf(letter) * ROW + 4;
}

function nameOf(stage: SignalStage): string {
  switch (stage.part) {
    case 'Plugboard':
      return 'Plugs';
    case 'Reflector':
      return reflectorLabel(stage);
    default:
      return stage.name;
  }
}
