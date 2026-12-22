import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { CipherConfiguratorHostComponent, CipherGateway, CipherRegistry, MessageStarter } from '@conundrum/cipher-kit';
import {
  CipherSettingBase,
  CiphersRepository,
  PersistedCipher,
  SettingDraftRepository,
  WorkspaceService,
  describeApiError,
} from '@conundrum/shared-domain';
import { firstValueFrom } from 'rxjs';
import { TestPanelComponent } from './test-panel.component';

/** How the bypass box writes a space, which couldn't be seen as it is. */
const SPACE_MARK = '␣';

/**
 * Module 2 — Settings Config.
 *
 * Creates, edits, tests and deletes the user's cipher settings, of any type. The page owns the choice of type, the
 * name, the summary, the bypass characters and saving; everything else in the form comes from the plug-in for the
 * setting's type. The setting in the form is a draft in its own store, so it's still there after visiting another page
 * or reloading this one. Saving goes through the shared ciphers store, so the Messages page sees changes immediately.
 */
@Component({
  selector: 'app-settings-config-entry',
  imports: [FormsModule, CipherConfiguratorHostComponent, TestPanelComponent],
  template: `
    <h2>Cipher Settings Config</h2>
    <div class="columns">
      <fieldset class="form">
        @if (editing(); as setting) {
          <legend>Edit “{{ setting.name }}”</legend>
        } @else {
          <legend>New {{ registry.displayName(type()) }} setting</legend>
          <div class="picker">
            <span id="cipher-type-label" class="caption">Cipher type</span>
            <div class="cards" role="group" aria-labelledby="cipher-type-label">
              @for (t of registry.types(); track t.type) {
                <button type="button" [attr.data-type]="t.type" [attr.aria-pressed]="t.type === type()" [disabled]="busy() || registry.status(t.type) === 'unsupported'" (click)="pick(t.type)">
                  <b>{{ t.displayName }}</b>
                  <span>{{ t.description }}</span>
                </button>
              } @empty {
                <span class="hint">{{ typesFailed() ? 'No cipher types to choose from.' : 'Loading…' }}</span>
              }
            </div>
          </div>
        }

        @if (draft(); as setting) {
          <div class="row">
            <label>Name <input [ngModel]="setting.name" (ngModelChange)="drafts.patch({ name: $event })" /></label>
            <label>Summary <input [ngModel]="setting.summary ?? ''" (ngModelChange)="drafts.patch({ summary: $event })" /></label>
          </div>
          <div class="bypass">
            <label>
              Characters that pass through unchanged
              <input autocomplete="off" spellcheck="false" aria-describedby="bypass-hint" [value]="bypassText()" (input)="setBypass($event)" />
            </label>
            <small id="bypass-hint">Such as a space or a full stop. They are passed on as typed. A space shows as {{ spaceMark }}.</small>
          </div>
          <cipher-configurator-host [setting]="setting" (settingChange)="configure($event)" />
        }

        <div class="actions">
          <button type="button" class="primary" (click)="saveSetting()" [disabled]="!canSave()">
            {{ editing() ? 'Save changes' : 'Save setting' }}
          </button>
          @if (draft()) {
            <button type="button" (click)="cancel()" [disabled]="busy()">Cancel</button>
          }
        </div>
        @if (savedName()) {
          <p class="ok" role="status">Saved “{{ savedName() }}”.</p>
        }
        @if (error()) {
          <p class="error" role="alert">
            {{ error() }}
            @if (conflict()) {
              <button type="button" (click)="loadLatest()" [disabled]="busy()">Load the latest</button>
            }
          </p>
        }
      </fieldset>

      <div class="side">
        @if (draft(); as setting) {
          <app-test-panel [setting]="setting" />
        }

        <fieldset>
          <legend>Saved settings</legend>
          @if (repo.status().value === 'pending') {
            <p class="hint">Loading…</p>
          }
          @if (workspace.openFailed()) {
            <p class="error" role="alert">
              Messages can't be started: this browser's storage couldn't be read.
              <button type="button" (click)="workspace.retry()">Try again</button>
            </p>
          }
          <ul>
            @for (s of repo.ciphers(); track s.id) {
              <li [class.editing]="s.id === editing()?.id">
                <div>
                  <span class="type">{{ registry.displayName(s.type) }}</span>
                  <span>{{ s.name }}</span>
                  @if (s.summary) { <small> — {{ s.summary }}</small> }
                  <small class="key-sheet">{{ summarize(s) }}</small>
                </div>
                <div class="actions">
                  <button type="button" (click)="edit(s)" [disabled]="busy() || registry.status(s.type) !== 'ready'">Edit</button>
                  <button type="button" (click)="newMessage(s)" [disabled]="busy() || !workspace.ready() || registry.status(s.type) !== 'ready'">New message</button>
                  <button type="button" (click)="remove(s.id)" [disabled]="busy()">Delete</button>
                </div>
              </li>
            } @empty {
              <li class="hint">No saved settings yet.</li>
            }
          </ul>
        </fieldset>
      </div>
    </div>
  `,
  styles: `
    h2 { margin: 0 0 1rem; }
    .columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 380px); gap: 1rem; align-items: start; }
    /* Stays in view below the header, so that the test can be watched while changing the form. */
    .side { position: sticky; top: 72px; max-height: calc(100vh - 88px); overflow-y: auto; display: flex; flex-direction: column; gap: 1rem; }
    fieldset { display: flex; flex-direction: column; gap: 0.75rem; }
    label { display: flex; flex-direction: column; gap: 0.25rem; color: var(--muted); }
    label input { color: var(--text); }
    .picker, .bypass { display: flex; flex-direction: column; gap: 0.25rem; }
    .caption { color: var(--muted); }
    .cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
    .cards button { display: flex; flex-direction: column; gap: 2px; text-align: left; padding: 10px 12px; background: var(--panel-2); border-radius: 10px; }
    .cards button[aria-pressed='true'] { border-color: var(--accent); box-shadow: inset 0 0 0 1px var(--accent); background: var(--panel-3); }
    .cards span { font-size: 11.5px; line-height: 1.35; color: var(--muted); }
    .row { display: flex; flex-wrap: wrap; gap: 0.75rem; }
    .row label { flex: 1 1 220px; }
    .bypass input { font-family: var(--mono); }
    .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
    .primary { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
    ul { list-style: none; padding: 0; margin: 0; }
    li { display: flex; flex-direction: column; gap: 0.5rem; padding: 0.75rem 0; }
    li + li { border-top: 1px solid var(--line); }
    li.editing { box-shadow: -10px 0 0 -7px var(--accent); }
    li button { padding: 3px 10px; font-size: 12px; }
    small { color: var(--muted); }
    .type { margin-right: 0.5rem; padding: 2px 7px; border: 1px solid var(--line); border-radius: 6px; font: 700 10px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
    .key-sheet { display: block; font-family: var(--mono); font-size: 11px; overflow-wrap: anywhere; }
    p { margin: 0; }
    .ok { color: var(--ok); }
    .hint { color: var(--muted); }
    .error { color: var(--err); }
    .error button { margin-left: 0.5rem; color: var(--text); }
    @media (max-width: 1000px) {
      .columns { grid-template-columns: minmax(0, 1fr); }
      .side { position: static; max-height: none; overflow: visible; }
    }
    @media (max-width: 760px) {
      .cards { grid-template-columns: minmax(0, 1fr); }
    }
  `,
})
export class RemoteEntryComponent {
  protected readonly repo = inject(CiphersRepository);
  protected readonly registry = inject(CipherRegistry);
  protected readonly drafts = inject(SettingDraftRepository);
  private readonly gateway = inject(CipherGateway);
  private readonly router = inject(Router);
  private readonly starter = inject(MessageStarter);
  protected readonly workspace = inject(WorkspaceService);

  readonly savedName = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);
  /** Whether the last save was refused because someone saved the setting in the meantime. */
  protected readonly conflict = signal(false);

  /** The setting in the form; `null` until the type's plug-in has made one. */
  readonly draft = this.drafts.draft;
  /** What the draft changes: a saved setting, or nothing when the form makes a new one. */
  protected readonly editing = computed(() => {
    const draft = this.draft();
    return draft?.id ? (this.repo.ciphers().find((s) => s.id === draft.id) ?? draft) : null;
  });
  /** The type of the next new setting. */
  protected readonly type = signal(this.draft()?.type ?? '');

  protected readonly spaceMark = SPACE_MARK;
  /** The draft's bypass characters as the box shows them. */
  protected readonly bypassText = computed(() => (this.draft()?.bypassCharacters ?? '').replaceAll(' ', SPACE_MARK));

  protected readonly canSave = computed(() => !this.busy() && !!this.draft()?.name.trim());

  /** Goes up whenever the form moves on, so a new setting that was still loading doesn't replace what came after. */
  private formVersion = 0;
  /** Whether the type list couldn't be loaded, so the picker stops saying it is loading. The error line says why. */
  protected readonly typesFailed = signal(false);

  constructor() {
    this.repo.load().subscribe({
      error: (err) => this.error.set(describeApiError(err, 'Could not load cipher settings.')),
      complete: () => this.keepOrphan(),
    });
    this.registry.load().then(
      ([first]) => {
        if (first && this.formVersion === 0 && !this.draft()) {
          this.fillForm(first.type);
        }
      },
      (err) => {
        this.typesFailed.set(true);
        this.error.set(describeApiError(err, 'Could not load the cipher types.'));
      },
    );
    // The list needs each type's plug-in to describe its settings and to know whether they can be edited. If the type
    // list can't be loaded, the error above says so.
    effect(() => {
      for (const type of new Set(this.repo.ciphers().map((s) => s.type))) {
        this.registry.resolve(type).catch(() => undefined);
      }
    });
  }

  startNew(type: string): void {
    this.clearMessages();
    this.fillForm(type);
  }

  /** Takes a click on a type's card. The card of the form's own type leaves the form as it is. */
  protected pick(type: string): void {
    if (type !== this.type() || !this.draft()) {
      this.startNew(type);
    }
  }

  /**
   * Takes what was typed in the bypass box: a space or its mark is a space, and a character counts once. The box then
   * shows what the draft holds.
   */
  protected setBypass(event: Event): void {
    const box = event.target as HTMLInputElement;
    const characters = [...new Set(box.value.replaceAll(SPACE_MARK, ' '))].join('');
    this.drafts.patch({ bypassCharacters: characters });

    const shown = characters.replaceAll(' ', SPACE_MARK);
    if (box.value !== shown) {
      // A mark for a space is as long as the space, so the caret can stay; a dropped character moves it to the end.
      const caret = box.value.length === shown.length ? box.selectionStart : null;
      box.value = shown;
      if (caret !== null) {
        box.setSelectionRange(caret, caret);
      }
    }
  }

  /** Fills the form with a new setting of `type`, as its plug-in makes it. */
  private async fillForm(type: string): Promise<void> {
    const version = ++this.formVersion;
    this.drafts.set(null);
    this.type.set(type);
    try {
      const plugin = await this.registry.resolve(type);
      const setting = plugin?.newSetting(await firstValueFrom(this.gateway.catalog(type)));
      if (version === this.formVersion) {
        this.drafts.set(setting ?? null);
        if (!setting) {
          this.error.set(`${this.registry.displayName(type)} isn't supported in this version.`);
        }
      }
    } catch (err) {
      if (version === this.formVersion) {
        this.error.set(describeApiError(err, `Could not load ${this.registry.displayName(type)}.`));
      }
    }
  }

  edit(setting: PersistedCipher): void {
    this.formVersion++;
    this.drafts.set(setting);
    this.clearMessages();
  }

  /** Throws the form away, and starts a new setting of the same type. */
  cancel(): void {
    this.startNew(this.type() || (this.draft()?.type ?? ''));
  }

  /** Takes the plug-in's change. The name, summary and bypass characters are the page's, whatever the plug-in sends back. */
  protected configure(setting: CipherSettingBase): void {
    const draft = this.draft();
    if (draft) {
      this.drafts.set({ ...setting, name: draft.name, summary: draft.summary, bypassCharacters: draft.bypassCharacters });
    }
  }

  /** The setting as its plug-in writes it on a key sheet. */
  protected summarize(setting: CipherSettingBase): string {
    if (this.registry.status(setting.type) === 'unsupported') {
      return 'Not supported in this version';
    }
    return this.registry.plugin(setting.type)?.summarize(setting) ?? '';
  }

  /** Opens a message on a saved setting, on the Messages page. */
  protected async newMessage(setting: PersistedCipher): Promise<void> {
    if (this.busy()) {
      return;
    }
    this.busy.set(true); // or a second click starts a second message
    this.clearMessages();
    try {
      await this.starter.open(setting);
      await this.router.navigateByUrl('/encrypt-decrypt');
    } catch (err) {
      this.error.set(describeApiError(err, 'Starting the message failed.'));
    } finally {
      this.busy.set(false);
    }
  }

  saveSetting(): void {
    const draft = this.draft();
    if (!draft) {
      return;
    }
    this.busy.set(true);
    this.clearMessages();
    const { id, ...setting } = { ...draft, name: draft.name.trim(), summary: draft.summary?.trim() || undefined };
    const save = id ? this.repo.update({ ...setting, id }) : this.repo.create(setting);
    save.subscribe({
      next: (saved) => {
        if (id) {
          this.cancel();
        } else {
          // Keep the key, ready for the next setting.
          this.drafts.patch({ name: '', summary: undefined });
        }
        this.savedName.set(saved.name);
        this.busy.set(false);
      },
      error: (err) => {
        this.error.set(describeApiError(err, 'Saving the setting failed.'));
        this.conflict.set(!!id && err instanceof HttpErrorResponse && err.status === 409);
        this.busy.set(false);
      },
    });
  }

  /** After a conflict: puts the latest version in the form, in place of these changes. */
  protected loadLatest(): void {
    const id = this.draft()?.id;
    if (!id) {
      return;
    }
    this.busy.set(true);
    this.repo.refresh(id).subscribe({
      next: (latest) => {
        this.edit(latest);
        this.busy.set(false);
      },
      error: (err) => {
        this.error.set(describeApiError(err, 'Could not load the latest version.'));
        this.busy.set(false);
      },
    });
  }

  remove(id: string): void {
    this.busy.set(true);
    this.error.set(null);
    this.repo.remove(id).subscribe({
      next: () => {
        if (this.draft()?.id === id) {
          this.cancel();
        }
        this.busy.set(false);
      },
      error: (err) => {
        this.error.set(describeApiError(err, 'Deleting the setting failed.'));
        this.busy.set(false);
      },
    });
  }

  /** A draft can outlive the setting it edits. Then it becomes a new setting, so that the work isn't lost. */
  private keepOrphan(): void {
    const draft = this.draft();
    if (draft?.id && !this.repo.ciphers().some((s) => s.id === draft.id)) {
      this.drafts.patch({ id: undefined, revision: undefined });
      this.error.set(`“${draft.name}” was deleted. Saving creates it again.`);
    }
  }

  private clearMessages(): void {
    this.error.set(null);
    this.savedName.set(null);
    this.conflict.set(false);
  }
}
