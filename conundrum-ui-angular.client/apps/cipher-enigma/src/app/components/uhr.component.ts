import { Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { keptText } from '@conundrum/cipher-kit';
import { UhrReference } from '../models/enigma-catalog';
import { UhrSetting } from '../models/enigma-setting';
import { uhrMiscabled } from '../models/section-summaries';
import { readUhrCode, writeUhrCode } from '../models/uhr-code';

/** The Enigma-Uhr: a box between the plugboard's cables whose dial changes what they connect. */
@Component({
  selector: 'enigma-uhr',
  imports: [FormsModule],
  template: `
    <label class="toggle">
      <input type="checkbox" [ngModel]="!!uhr()" (ngModelChange)="uhrChange.emit($event ? { position: 0 } : null)" />
      Uhr attached
    </label>
    @if (uhr(); as dial) {
      <label>
        Uhr position
        <input type="number" min="0" [attr.max]="reference().positions - 1" [ngModel]="dial.position" (ngModelChange)="turn($event)" />
      </label>
      <label>
        Uhr code
        <input class="code" maxlength="4" autocomplete="off" spellcheck="false" [ngModel]="code()" (ngModelChange)="typeCode($event)" />
      </label>
      @if (miscabled()) {
        <p role="alert">The Uhr needs exactly {{ reference().cables }} cables.</p>
      }
    }
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
    label { display: flex; align-items: center; gap: 8px; color: var(--muted); }
    input { width: 5.5em; color: var(--text); font-family: var(--mono); }
    .toggle input { width: auto; }
    .code { text-transform: uppercase; letter-spacing: 0.2em; }
    p { margin: 0; color: var(--err); }
  `,
})
export class UhrComponent {
  readonly uhr = input.required<UhrSetting | null | undefined>();
  readonly reference = input.required<UhrReference>();
  /** How many cables are plugged in. */
  readonly cables = input.required<number>();

  /** `null` when it was taken off. */
  readonly uhrChange = output<UhrSetting | null>();

  protected readonly miscabled = computed(() => uhrMiscabled(this.uhr(), this.cables(), this.reference()));
  private readonly written = computed(() => writeUhrCode(this.uhr()?.position ?? 0, this.reference()));
  /** One position has many codes, so the one that was typed stays. */
  protected readonly code = keptText(this.written, (text) => {
    const position = readUhrCode(text, this.reference());
    return position === null ? '' : writeUhrCode(position, this.reference());
  });

  protected turn(position: number | null): void {
    if (position !== null && Number.isInteger(position) && position >= 0 && position < this.reference().positions) {
      this.uhrChange.emit({ position });
    }
  }

  protected typeCode(text: string): void {
    this.code.set(text);
    this.turn(readUhrCode(text, this.reference()));
  }
}
