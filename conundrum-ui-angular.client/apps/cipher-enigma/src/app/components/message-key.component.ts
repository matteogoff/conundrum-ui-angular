import { Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CipherGateway, SegmentedComponent } from '@conundrum/cipher-kit';
import { describeApiError } from '@conundrum/shared-domain';
import { EnigmaKeysResponse, EnigmaState, keysRequest } from '../models/enigma-keys';
import { EnigmaMachineSetting } from '../models/enigma-setting';
import { MessageKeyProcedure, NEW_PROCEDURE, randomLetters, windowLetters, withWindowLetters } from '../models/message-key';

/**
 * Takes the operator through the message-key procedure. It works the indicator out beside the machine, so nothing of it
 * goes on the tape, and then sets the start. Once the message has letters, only the result is left to see.
 */
@Component({
  selector: 'enigma-message-key',
  imports: [SegmentedComponent],
  template: `
    @if (!locked()) {
      <details [open]="!!procedure()">
        <summary>Message key procedure</summary>
        <cipher-segmented label="Role" [options]="roles" [value]="current().role" (valueChange)="change({ role: $event, key: '', indicator: '' })" />
        <ol>
          <li>
            <label>
              Grundstellung
              <input [attr.maxlength]="count()" [placeholder]="dots()" autocomplete="off" spellcheck="false" [value]="current().base" (input)="type($event, 'base')" />
            </label>
            @if (sending()) {
              <button type="button" (click)="change({ base: random(), indicator: '' })">Random</button>
            }
            <button type="button" [disabled]="!full('base')" (click)="turnTo(current().base)">Set rotors</button>
          </li>
          <li>
            @if (sending()) {
              <label>
                Message key
                <input [attr.maxlength]="count()" [placeholder]="dots()" autocomplete="off" spellcheck="false" [value]="current().key" (input)="type($event, 'key')" />
              </label>
              <button type="button" (click)="change({ key: random(), indicator: '' })">Random</button>
            } @else {
              <label>
                Received indicator
                <input [attr.maxlength]="count()" [placeholder]="dots()" autocomplete="off" spellcheck="false" [value]="current().indicator" (input)="type($event, 'indicator')" />
              </label>
            }
            <button type="button" [disabled]="busy() || !full('base') || !full(sending() ? 'key' : 'indicator')" (click)="run()">Type it</button>
            @if (done()) {
              <output>{{ sending() ? 'Indicator' : 'Message key' }} <b>{{ sending() ? current().indicator : current().key }}</b></output>
            }
          </li>
          <li>
            <button type="button" [disabled]="!done()" (click)="turnTo(current().key)">Set rotors to {{ done() ? current().key : 'the message key' }}</button>
            then type the {{ sending() ? 'message' : 'ciphertext' }}.
          </li>
        </ol>
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
      </details>
    }
    @if (done()) {
      <p class="header">
        {{ sending() ? 'Send in front of the message:' : 'Header received:' }} <b>{{ current().base }} {{ current().indicator }}</b>
      </p>
    }
  `,
  styles: `
    :host { display: block; width: 100%; max-width: 560px; }
    details { padding: 8px 14px; background: var(--well); border: 1px solid var(--line); border-radius: var(--radius); }
    summary { cursor: pointer; color: var(--muted); }
    cipher-segmented { margin-top: 10px; }
    ol { display: flex; flex-direction: column; gap: 10px; margin: 12px 0 4px; padding-left: 1.4em; color: var(--muted); }
    li::marker { font: 700 12px var(--mono); }
    label { display: inline-flex; align-items: center; gap: 8px; }
    input { width: 6.5em; color: var(--text); font-family: var(--mono); letter-spacing: 0.2em; text-align: center; text-transform: uppercase; }
    button, output { margin-left: 8px; }
    li > button:first-child { margin-left: 0; }
    b { font-family: var(--mono); letter-spacing: 0.15em; color: var(--amber); }
    p { margin: 8px 0 0; }
    .header { text-align: center; color: var(--muted); }
    .error { color: var(--err); }
  `,
})
export class MessageKeyComponent {
  private readonly gateway = inject(CipherGateway);
  private readonly destroyed = inject(DestroyRef);

  readonly setting = input.required<EnigmaMachineSetting>();
  readonly start = input.required<EnigmaState>();
  readonly locked = input.required<boolean>();
  /** `undefined` until the operator has begun. */
  readonly procedure = input.required<MessageKeyProcedure | undefined>();

  readonly procedureChange = output<MessageKeyProcedure>();
  readonly setStart = output<EnigmaState>();

  protected readonly roles = [
    { value: 'sending' as const, name: 'Sending' },
    { value: 'receiving' as const, name: 'Receiving' },
  ];
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly current = computed(() => this.procedure() ?? NEW_PROCEDURE);
  protected readonly sending = computed(() => this.current().role === 'sending');
  protected readonly count = computed(() => windowLetters(this.start()).length);
  protected readonly dots = computed(() => '·'.repeat(this.count()));
  protected readonly done = computed(() => this.full('base') && this.full('key') && this.full('indicator'));

  protected full(field: 'base' | 'key' | 'indicator'): boolean {
    return this.current()[field].length === this.count();
  }

  protected random(): string {
    return randomLetters(this.count());
  }

  protected change(change: Partial<MessageKeyProcedure>): void {
    this.error.set(null);
    this.procedureChange.emit({ ...this.current(), ...change });
  }

  /** Takes what was typed. What had been worked out from the old letters no longer holds. */
  protected type(event: Event, field: 'base' | 'key' | 'indicator'): void {
    const input = event.target as HTMLInputElement;
    const letters = input.value.toUpperCase().replace(/[^A-Z]/g, '');
    if (input.value.length !== letters.length) {
      input.value = letters;
    }
    this.change({ [this.sending() ? 'indicator' : 'key']: '', [field]: letters });
  }

  protected turnTo(letters: string): void {
    this.setStart.emit(withWindowLetters(this.start(), letters));
  }

  /** Enciphers the message key, or deciphers the indicator: on an Enigma that's the same. */
  protected run(): void {
    const { base, key, indicator } = this.current();
    const body = keysRequest(this.setting(), withWindowLetters(this.start(), base), this.sending() ? key : indicator);
    this.busy.set(true);
    this.gateway
      .keys('Enigma', body)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (response) => {
          const result = (response as EnigmaKeysResponse).steps.map((step) => step.output).join('');
          this.busy.set(false);
          this.change(this.sending() ? { indicator: result } : { key: result });
        },
        error: (err) => {
          this.busy.set(false);
          this.error.set(describeApiError(err, "The machine didn't answer. Try again."));
        },
      });
  }
}
