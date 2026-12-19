import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { CipherRunner } from '@conundrum/cipher-kit';
import { Message, describeApiError } from '@conundrum/shared-domain';
import { inGroups } from './tape';

/**
 * Runs a whole text through the message's machine, from its start. It's a way to look, not to type: the tape and the
 * wheels stay as they are.
 */
@Component({
  selector: 'app-paste-panel',
  imports: [FormsModule],
  template: `
    <fieldset>
      <legend>Paste a message</legend>
      <label>
        Message
        <textarea rows="6" maxlength="10000" spellcheck="false" placeholder="The whole text, plain or enciphered" [ngModel]="text()" (ngModelChange)="text.set($event)"></textarea>
      </label>
      <div class="foot">
        <button type="button" class="primary" [disabled]="busy() || !letters()" (click)="encode()">Encode</button>
        <small>Runs from this message's start. The tape and the wheels don't move.</small>
      </div>
      @if (result(); as output) {
        <div class="result" role="status"><pre>{{ output }}</pre></div>
      }
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
    </fieldset>
  `,
  styles: `
    fieldset { display: flex; flex-direction: column; gap: 0.75rem; }
    label { display: flex; flex-direction: column; gap: 0.25rem; color: var(--muted); }
    textarea { color: var(--text); font-family: var(--mono); resize: vertical; }
    .foot { display: flex; align-items: center; gap: 0.75rem; }
    .primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
    small { color: var(--muted); }
    .result { padding: 10px 12px; background: var(--well); border: 1px solid var(--line); border-radius: 8px; }
    pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 15px/1.8 var(--mono); color: var(--amber); }
    p { margin: 0; }
    .error { color: var(--err); }
  `,
})
export class PastePanelComponent {
  private readonly runner = inject(CipherRunner);
  private readonly destroyed = inject(DestroyRef);

  readonly message = input.required<Message>();

  protected readonly text = signal('');
  protected readonly result = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);

  /** The text as the machine can take it: spaces and line ends go, unless the setting lets a space through. */
  protected readonly letters = computed(() => {
    const space = this.message().key.bypassCharacters?.includes(' ') ? ' ' : '';
    return this.text().trim().toUpperCase().replace(/\s+/g, space);
  });

  protected encode(): void {
    const { key, startState } = this.message();
    this.busy.set(true);
    this.result.set(null);
    this.error.set(null);
    this.runner
      .press(key, startState, this.letters())
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: (steps) => {
          this.result.set(inGroups(steps.map((step) => step.output).join('')));
          this.busy.set(false);
        },
        error: (err) => {
          this.error.set(describeApiError(err, 'Encoding the message failed.'));
          this.busy.set(false);
        },
      });
  }
}
