import { Component, ElementRef, afterRenderEffect, computed, input, output, signal, viewChild } from '@angular/core';
import { Message } from '@conundrum/shared-domain';
import { inGroups, segments } from './tape';

/** What went into the machine and what came out, with the ways to take it back. */
@Component({
  selector: 'app-tape',
  template: `
    <fieldset>
      <legend>Tape</legend>
      <div class="paper" #paper tabindex="0" role="group" aria-label="Letters">
        @for (s of rows(); track $index) {
          @if (s.mark) {
            <p class="mark">{{ s.mark }}</p>
          }
          <p><small>In</small><span class="in">{{ s.input }}<span class="pending">{{ s.pending }}</span></span></p>
          <p><small>Out</small><span class="out">{{ s.output }}</span></p>
        }
      </div>
      <p class="spoken" aria-live="polite">
        @if (message().lastStep; as step) {
          {{ step.input }} became {{ step.output }}
        }
      </p>
      <div class="actions">
        <button type="button" [disabled]="!message().pending && !message().history.length" title="Backspace does the same" (click)="undo.emit()">Undo</button>
        <button type="button" [disabled]="!message().tape.output" (click)="copy()">{{ copied() === message().tape.output ? 'Copied' : 'Copy output' }}</button>
        <button type="button" [disabled]="!message().pending && !message().tape.input" (click)="clear.emit()">Clear</button>
      </div>
      @if (copyFailed()) {
        <p class="problem" role="alert">The browser didn't allow the copy. Select the output on the tape and copy it yourself.</p>
      }
    </fieldset>
  `,
  styles: `
    fieldset { display: flex; flex-direction: column; gap: 0.75rem; }
    .paper { min-height: 6rem; max-height: 24rem; overflow-y: auto; padding: 10px 12px; background: var(--well); border: 1px solid var(--line); border-radius: 8px; font: 15px/1.8 var(--mono); }
    p { display: grid; grid-template-columns: 34px minmax(0, 1fr); margin: 0; }
    small { padding-top: 5px; font-size: 10px; color: var(--faint); text-transform: uppercase; }
    span { white-space: pre-wrap; overflow-wrap: anywhere; }
    .in { color: var(--muted); }
    .out { color: var(--amber); }
    .pending { color: var(--faint); opacity: 0.6; }
    .mark { display: block; margin: 6px 0; padding-top: 4px; border-top: 1px dashed var(--line); font-size: 11px; color: var(--note); }
    .spoken { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .problem { display: block; color: var(--err); }
  `,
})
export class TapeComponent {
  readonly message = input.required<Message>();

  readonly undo = output<void>();
  readonly clear = output<void>();

  private readonly paper = viewChild.required<ElementRef<HTMLElement>>('paper');

  /** The output that was copied last. */
  protected readonly copied = signal<string | null>(null);
  /** Whether the browser refused the last copy. */
  protected readonly copyFailed = signal(false);

  protected readonly rows = computed(() => {
    const { tape, pending } = this.message();
    const parts = segments(tape);
    return parts.map(({ mark, input: typed, output: result }, i) => {
      // Group the pending letters along with the answered ones, so that nothing shifts when the answer comes.
      const letters = i === parts.length - 1 ? typed + pending : typed;
      const all = inGroups(letters);
      const answered = all === letters ? typed.length : inGroups(typed).length;
      return { mark, input: all.slice(0, answered), pending: all.slice(answered), output: inGroups(result) };
    });
  });

  constructor() {
    // Follows the typing.
    afterRenderEffect({
      write: () => {
        this.rows();
        const { nativeElement } = this.paper();
        nativeElement.scrollTop = nativeElement.scrollHeight;
      },
    });
  }

  protected async copy(): Promise<void> {
    const { output: letters } = this.message().tape;
    try {
      await navigator.clipboard.writeText(inGroups(letters));
      this.copied.set(letters);
      this.copyFailed.set(false);
    } catch {
      // Refused, or there is no clipboard: a page that isn't served over HTTPS has none.
      this.copyFailed.set(true);
    }
  }
}
