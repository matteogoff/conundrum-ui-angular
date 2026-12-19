import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CipherConfiguratorHostComponent, CipherGateway, CipherRegistry } from '@conundrum/cipher-kit';
import { CipherSettingBase, CiphersRepository, PersistedCipher, describeApiError } from '@conundrum/shared-domain';
import { firstValueFrom } from 'rxjs';

/**
 * Module 2 — Settings Config.
 *
 * Creates, edits and deletes the user's cipher settings, of any type. The page owns the name, the summary and saving;
 * everything else in the form comes from the plug-in for the setting's type. Writes go through the shared Elf store,
 * so the Encrypt / Decrypt remote sees changes immediately.
 */
@Component({
  selector: 'app-settings-config-entry',
  imports: [FormsModule, CipherConfiguratorHostComponent],
  template: `
    <section>
      <h2>Cipher Settings Config</h2>

      <fieldset>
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
          <label>Name <input [ngModel]="setting.name" (ngModelChange)="patch({ name: $event })" /></label>
          <label>Summary <input [ngModel]="setting.summary ?? ''" (ngModelChange)="patch({ summary: $event })" /></label>
          <cipher-configurator-host [setting]="setting" (settingChange)="configure($event)" />
        }

        <div class="actions">
          <button type="button" (click)="saveSetting()" [disabled]="!canSave()">
            {{ editing() ? 'Save changes' : 'Save setting' }}
          </button>
          @if (editing()) {
            <button type="button" (click)="cancelEdit()" [disabled]="busy()">Cancel</button>
          }
        </div>
        @if (savedName()) {
          <p class="ok" role="status">Saved “{{ savedName() }}”.</p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
      </fieldset>

      <fieldset>
        <legend>Saved settings</legend>
        @if (repo.status().value === 'pending') {
          <p class="hint">Loading…</p>
        }
        <ul>
          @for (s of repo.ciphers(); track s.id) {
            <li>
              <div>
                <span class="type">{{ registry.displayName(s.type) }}</span>
                <span>{{ s.name }}</span>
                @if (s.summary) { <small> — {{ s.summary }}</small> }
                <small class="key-sheet">{{ summarize(s) }}</small>
              </div>
              <button type="button" (click)="edit(s)" [disabled]="busy() || registry.status(s.type) !== 'ready'">Edit</button>
              <button type="button" (click)="remove(s.id)" [disabled]="busy()">Delete</button>
            </li>
          } @empty {
            <li class="hint">No saved settings yet.</li>
          }
        </ul>
      </fieldset>
    </section>
  `,
  styles: `
    section { display: flex; flex-direction: column; gap: 1rem; max-width: 60rem; }
    h2 { margin: 0; }
    fieldset { display: flex; flex-direction: column; gap: 0.75rem; }
    label { display: flex; flex-direction: column; gap: 0.25rem; color: var(--muted); }
    label input, label select { color: var(--text); }
    .actions { display: flex; gap: 0.5rem; }
    ul { list-style: none; padding: 0; margin: 0; }
    li { display: flex; gap: 0.5rem; align-items: center; padding: 0.5rem 0; }
    li + li { border-top: 1px solid var(--line); }
    li > div { flex: 1; min-width: 0; }
    small { color: var(--muted); }
    .type { margin-right: 0.5rem; padding: 2px 7px; border: 1px solid var(--line); border-radius: 6px; font: 700 10px var(--mono); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
    .key-sheet { display: block; font-family: var(--mono); font-size: 11px; overflow-wrap: anywhere; }
    p { margin: 0; }
    .ok { color: var(--ok); }
    .hint { color: var(--muted); }
    .error { color: var(--err); }
  `,
})
export class RemoteEntryComponent {
  protected readonly repo = inject(CiphersRepository);
  protected readonly registry = inject(CipherRegistry);
  private readonly gateway = inject(CipherGateway);

  readonly savedName = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  /** The saved setting loaded into the form, or `null` when the form creates a new one. */
  readonly editing = signal<PersistedCipher | null>(null);
  /** The setting in the form; `null` until the type's plug-in has made one. */
  readonly draft = signal<CipherSettingBase | null>(null);
  /** The type of the next new setting. */
  protected readonly type = signal('');

  protected readonly canSave = computed(() => !this.busy() && !!this.draft()?.name.trim());

  /** Goes up whenever the form moves on, so a new setting that was still loading doesn't replace what came after. */
  private formVersion = 0;

  constructor() {
    this.repo.load().subscribe({
      error: (err) => this.error.set(describeApiError(err, 'Could not load cipher settings.')),
    });
    this.registry.load().then(
      ([first]) => {
        if (first && this.formVersion === 0) {
          this.startNew(first.type);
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

  /** Fills the form with a new setting of `type`, as its plug-in makes it. */
  async startNew(type: string): Promise<void> {
    const version = ++this.formVersion;
    this.editing.set(null);
    this.draft.set(null);
    this.type.set(type);
    try {
      const plugin = await this.registry.resolve(type);
      const setting = plugin?.newSetting(await firstValueFrom(this.gateway.catalog(type)));
      if (version === this.formVersion) {
        this.draft.set(setting ?? null);
        this.error.set(setting ? null : `${this.registry.displayName(type)} isn't supported in this version.`);
      }
    } catch (err) {
      if (version === this.formVersion) {
        this.error.set(describeApiError(err, `Could not load ${this.registry.displayName(type)}.`));
      }
    }
  }

  edit(setting: PersistedCipher): void {
    this.formVersion++;
    this.editing.set(setting);
    this.draft.set(setting);
    this.error.set(null);
    this.savedName.set(null);
  }

  cancelEdit(): void {
    this.startNew(this.type() || (this.editing()?.type ?? ''));
  }

  protected patch(change: Partial<CipherSettingBase>): void {
    this.draft.update((draft) => draft && { ...draft, ...change });
  }

  /** Takes the plug-in's change. The name and summary are the page's, whatever the plug-in sends back. */
  protected configure(setting: CipherSettingBase): void {
    this.draft.update((draft) => draft && { ...setting, name: draft.name, summary: draft.summary });
  }

  /** The setting as its plug-in writes it on a key sheet. */
  protected summarize(setting: CipherSettingBase): string {
    if (this.registry.status(setting.type) === 'unsupported') {
      return 'Not supported in this version';
    }
    return this.registry.plugin(setting.type)?.summarize(setting) ?? '';
  }

  saveSetting(): void {
    const draft = this.draft();
    if (!draft) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.savedName.set(null);
    const setting = { ...draft, name: draft.name.trim(), summary: draft.summary?.trim() || undefined };
    const editing = this.editing();
    const save = editing ? this.repo.update({ ...setting, id: editing.id }) : this.repo.create(setting);
    save.subscribe({
      next: (saved) => {
        this.savedName.set(saved.name);
        if (editing) {
          this.cancelEdit();
        } else {
          // Keep the key, ready for the next setting.
          this.patch({ name: '', summary: undefined });
        }
        this.busy.set(false);
      },
      error: (err) => {
        this.error.set(describeApiError(err, 'Saving the setting failed.'));
        this.busy.set(false);
      },
    });
  }

  remove(id: string): void {
    this.busy.set(true);
    this.error.set(null);
    this.repo.remove(id).subscribe({
      next: () => {
        if (this.editing()?.id === id) {
          this.cancelEdit();
        }
        this.busy.set(false);
      },
      error: (err) => {
        this.error.set(describeApiError(err, 'Deleting the setting failed.'));
        this.busy.set(false);
      },
    });
  }
}
