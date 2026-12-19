import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { CipherDirection, CipherGateway, CipherRegistry, DIRECTIONS, SegmentedComponent } from '@conundrum/cipher-kit';
import { CipherSettingBase, describeApiError } from '@conundrum/shared-domain';
import { Observable, catchError, debounceTime, distinctUntilChanged, from, map, of, switchMap } from 'rxjs';

/** What came of pressing the keys: the output, or why there is none. */
type TestResult = { output: string } | { problem: string };

interface TestRun {
  setting: CipherSettingBase;
  input: string;
  direction: CipherDirection;
}

/**
 * Tries out a setting before it is saved: every change presses all the letters again, from the setting's own start.
 * Nothing here is kept.
 */
@Component({
  selector: 'app-test-panel',
  imports: [FormsModule, SegmentedComponent],
  template: `
    <fieldset>
      <legend>Test</legend>
      @if (!reciprocal()) {
        <cipher-segmented label="Test direction" [options]="directions" [value]="direction()" (valueChange)="direction.set($event)" />
      }
      <label>
        Type a few letters
        <input placeholder="HELLO" autocomplete="off" spellcheck="false" maxlength="200" [ngModel]="text()" (ngModelChange)="text.set($event)" />
      </label>
      <output aria-live="polite">
        @if (result(); as r) {
          @if ('output' in r) {
            <pre>{{ r.output }}</pre>
          } @else {
            <p class="problem">{{ r.problem }}</p>
          }
        }
      </output>
      <div class="foot">
        <small>Uses the setting as it is in the form, from its start. Nothing is saved.</small>
        <button type="button" [disabled]="!text()" (click)="text.set('')">Clear</button>
      </div>
    </fieldset>
  `,
  styles: `
    fieldset { display: flex; flex-direction: column; align-items: start; gap: 0.75rem; }
    label { align-self: stretch; display: flex; flex-direction: column; gap: 0.25rem; color: var(--muted); }
    input { font-family: var(--mono); color: var(--text); text-transform: uppercase; }
    output { align-self: stretch; min-height: 2.4rem; padding: 0.5rem 0.75rem; background: var(--well); border: 1px solid var(--line); border-radius: 8px; }
    pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; font: 700 16px var(--mono); letter-spacing: 0.08em; color: var(--amber); }
    p { margin: 0; }
    .problem { color: var(--err); }
    .foot { align-self: stretch; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
    small { color: var(--muted); }
  `,
})
export class TestPanelComponent {
  private readonly registry = inject(CipherRegistry);
  private readonly gateway = inject(CipherGateway);

  /** The unsaved setting from the form. */
  readonly setting = input.required<CipherSettingBase>();

  protected readonly directions = DIRECTIONS;
  protected readonly text = signal('');
  protected readonly direction = signal<CipherDirection>('encrypt');
  protected readonly reciprocal = computed(() => this.registry.descriptor(this.setting().type)?.reciprocal ?? true);

  private readonly run = computed<TestRun>(() => ({
    // The server checks the whole setting, but a draft may not have a name yet. The machine doesn't use it.
    setting: { ...this.setting(), name: 'Test', summary: undefined },
    input: this.text().toUpperCase(),
    direction: this.direction(),
  }));

  protected readonly result = toSignal(
    toObservable(this.run).pipe(
      debounceTime(250),
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      switchMap((run) => (run.input ? this.press(run) : of(null))),
    ),
    { initialValue: null },
  );

  private press({ setting, input: keys, direction }: TestRun): Observable<TestResult> {
    const { type } = setting;
    return from(this.registry.resolve(type)).pipe(
      switchMap((plugin) => {
        if (!plugin) {
          return of({ problem: 'Not supported in this version.' });
        }
        return this.gateway.catalog(type).pipe(
          switchMap((catalog) => {
            const start = plugin.startState(setting, catalog);
            return this.gateway
              .keys(type, plugin.keysRequest(setting, start, keys, { direction }))
              .pipe(map((response) => ({ output: plugin.readKeys(response, start).map((step) => step.output).join('') })));
          }),
        );
      }),
      catchError((error: unknown) => of({ problem: describeApiError(error, 'The test failed.') })),
    );
  }
}
