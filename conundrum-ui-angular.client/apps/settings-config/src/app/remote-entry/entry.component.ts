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

/**
 * Module 2 — Settings Config.
 *
 * Creates, edits, tests and deletes the user's cipher settings, of any type. The page owns the name, the summary and
 * saving; everything else in the form comes from the plug-in for the setting's type. The setting in the form is a
 * draft in its own store, so it's still there after visiting another page or reloading this one. Saving goes through
 * the shared ciphers store, so the Messages page sees changes immediately.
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
          <label>
            Cipher type
            <select [ngModel]="type()" (ngModelChange)="startNew($event)" [disabled]="busy()">
              @for (t of registry.types(); track t.type) {
                <option [ngValue]="t.type" [disabled]="registry.status(t.type) === 'unsupported'">{{ t.displayName }}</option>
              }
            </select>
          </label>
        }

        @if (draft(); as setting) {
          <div class="row">
            <label>Name <input [ngModel]="setting.name" (ngModelChange)="drafts.patch({ name: $event })" /></label>
            <label>Summary <input [ngModel]="setting.summary ?? ''" (ngModelChange)="drafts.patch({ summary: $event })" /></label>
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
    label input, label select { color: var(--text); }
    .row { display: flex; flex-wrap: wrap; gap: 0.75rem; }
    .row label { flex: 1 1 220px; }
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

  protected readonly canSave = computed(() => !this.busy() && !!this.draft()?.name.trim());

  /** Goes up whenever the form moves on, so a new setting that was still loading doesn't replace what came after. */
  private formVersion = 0;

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
      (err) => this.error.set(describeApiError(err, 'Could not load the cipher types.')),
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

  /** Takes the plug-in's change. The name and summary are the page's, whatever the plug-in sends back. */
  protected configure(setting: CipherSettingBase): void {
    const draft = this.draft();
    if (draft) {
      this.drafts.set({ ...setting, name: draft.name, summary: draft.summary });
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
