import { Component, ElementRef, afterRenderEffect, computed, inject, input, output, viewChildren } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CipherRegistry } from '@conundrum/cipher-kit';
import { CiphersRepository, PersistedCipher } from '@conundrum/shared-domain';

/** Picks the saved setting for a new message. The one used last comes first, ready for Enter. */
@Component({
  selector: 'app-new-message',
  imports: [RouterLink],
  template: `
    <fieldset>
      <legend>New message from a saved setting</legend>
      @if (repo.status().value === 'pending') {
        <p>Loading…</p>
      }
      <ul>
        @for (s of settings(); track s.id) {
          <li>
            <button type="button" #choice [disabled]="disabled() || registry.status(s.type) !== 'ready'" (click)="pick.emit(s)">
              <span class="type">{{ registry.displayName(s.type) }}</span> {{ s.name }}
              @if (s.id === lastId()) { <em>last used</em> }
              <small>{{ describe(s) }}</small>
            </button>
          </li>
        } @empty {
          @if (repo.status().value === 'success') {
            <li>No saved settings yet.</li>
          }
        }
      </ul>
      <p>Keys are made and changed in <a routerLink="/settings-config">Settings</a>.</p>
    </fieldset>
  `,
  styles: `
    fieldset { display: flex; flex-direction: column; gap: 0.75rem; }
    ul { display: flex; flex-direction: column; gap: 6px; max-height: 24rem; margin: 0; padding: 2px; overflow-y: auto; list-style: none; }
    li > button { width: 100%; padding: 10px 12px; text-align: left; }
    .type { margin-right: 0.5rem; padding: 2px 7px; border: 1px solid var(--line); border-radius: 6px; font: 700 10px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
    em { margin-left: 0.5rem; font-size: 11px; font-style: normal; color: var(--amber); }
    small { display: block; margin-top: 4px; font: 11px var(--mono); color: var(--muted); overflow-wrap: anywhere; }
    p { margin: 0; color: var(--muted); }
  `,
})
export class NewMessageComponent {
  protected readonly repo = inject(CiphersRepository);
  protected readonly registry = inject(CipherRegistry);

  /** The setting of the last message. */
  readonly lastId = input<string | null>(null);
  /** While a message is being started from the last pick. */
  readonly disabled = input(false);
  readonly pick = output<PersistedCipher>();

  private readonly choices = viewChildren<ElementRef<HTMLButtonElement>>('choice');

  protected readonly settings = computed(() => {
    const last = this.lastId();
    return [...this.repo.ciphers()].sort((a, b) => Number(b.id === last) - Number(a.id === last));
  });

  constructor() {
    // Settings can still be loading, and can't be picked until their plug-in is there.
    let focused = false;
    afterRenderEffect(() => {
      const [first] = this.settings();
      const button = this.choices()[0]?.nativeElement;
      if (!focused && button && this.registry.status(first.type) === 'ready') {
        focused = true;
        button.focus();
      }
    });
  }

  protected describe(setting: PersistedCipher): string {
    return this.registry.status(setting.type) === 'unsupported'
      ? 'Not supported in this version'
      : (this.registry.plugin(setting.type)?.summarize(setting) ?? '');
  }
}
