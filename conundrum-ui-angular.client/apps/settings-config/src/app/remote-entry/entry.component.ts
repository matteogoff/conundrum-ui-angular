import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CiphersRepository, PersistedCipher, describeApiError } from '@conundrum/shared-domain';
import { applyEnigmaSettingForm, buildEnigmaSetting, toEnigmaSettingForm } from './enigma-setting.factory';

/**
 * Module 2 — Settings Config.
 *
 * Starter UI: define an Enigma I cipher setting (name, starting positions,
 * plugboard), save it to the document store, and manage the saved list: edit a
 * saved setting's name, summary, starting positions and plugboard, or delete it.
 * Writes go through the shared Elf store, so the Encrypt / Decrypt remote sees
 * changes immediately. A full rotor/reflector editor and recipient assignments
 * are planned follow-ups.
 */
@Component({
  selector: 'app-settings-config-entry',
  imports: [FormsModule],
  template: `
    <section class="sc">
      <h2>Cipher Settings Config</h2>

      <fieldset>
        @if (editing(); as setting) {
          <legend>Edit “{{ setting.name }}”</legend>
        } @else {
          <legend>New Enigma I setting (rotors I-II-III, reflector B)</legend>
        }
        <label>Name <input [(ngModel)]="name" /></label>
        <label>Summary <input [(ngModel)]="summary" /></label>
        <label>
          Starting positions
          <input [(ngModel)]="startingPositions" [attr.maxlength]="rotorCount()" [placeholder]="'A'.repeat(rotorCount())" />
        </label>
        <label>Plugboard pairs <input [(ngModel)]="plugboard" placeholder="AB CD EF" /></label>
        <div class="actions">
          <button (click)="saveSetting()" [disabled]="busy() || !name.trim()">
            {{ editing() ? 'Save changes' : 'Save setting' }}
          </button>
          @if (editing()) {
            <button type="button" (click)="cancelEdit()" [disabled]="busy()">Cancel</button>
          }
        </div>
        @if (savedName()) {
          <p class="ok">Saved “{{ savedName() }}”.</p>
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
              <span>{{ s.name }}</span>
              @if (s.summary) { <small> — {{ s.summary }}</small> }
              <button (click)="edit(s)" [disabled]="busy()">Edit</button>
              <button (click)="remove(s.id)" [disabled]="busy()">Delete</button>
            </li>
          } @empty {
            <li class="hint">No saved settings yet.</li>
          }
        </ul>
      </fieldset>

      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </section>
  `,
  styles: [
    `
      .sc { display: flex; flex-direction: column; gap: 1rem; max-width: 40rem; }
      fieldset { display: flex; flex-direction: column; gap: 0.5rem; }
      label { display: flex; flex-direction: column; gap: 0.25rem; }
      .actions { display: flex; gap: 0.5rem; }
      ul { list-style: none; padding: 0; margin: 0; }
      li { display: flex; gap: 0.5rem; align-items: baseline; padding: 0.25rem 0; }
      li button:first-of-type { margin-left: auto; }
      .ok { color: #1b5e20; }
      .hint { color: #555; }
      .error { color: #b00020; }
    `,
  ],
})
export class RemoteEntryComponent {
  protected readonly repo = inject(CiphersRepository);

  name = '';
  summary = '';
  startingPositions = 'AAA';
  plugboard = '';

  readonly savedName = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  /** The saved setting loaded into the form, or `null` when the form creates a new one. */
  readonly editing = signal<PersistedCipher | null>(null);

  /** Starting positions take one letter per rotor: 3 for a new Enigma I. */
  protected readonly rotorCount = computed(() => this.editing()?.rotors.length ?? 3);

  constructor() {
    this.repo.load().subscribe({
      error: (err) => this.error.set(describeApiError(err, 'Could not load cipher settings.')),
    });
  }

  edit(setting: PersistedCipher): void {
    this.editing.set(setting);
    this.error.set(null);
    this.savedName.set(null);
    const form = toEnigmaSettingForm(setting);
    this.name = form.name;
    this.summary = form.summary;
    this.startingPositions = form.startingPositions;
    this.plugboard = form.plugboard;
  }

  cancelEdit(): void {
    this.editing.set(null);
    this.resetForm();
  }

  saveSetting(): void {
    this.busy.set(true);
    this.error.set(null);
    this.savedName.set(null);
    const form = {
      name: this.name,
      summary: this.summary,
      startingPositions: this.startingPositions,
      plugboard: this.plugboard,
    };
    const editing = this.editing();
    const save = editing ? this.repo.update(applyEnigmaSettingForm(editing, form)) : this.repo.create(buildEnigmaSetting(form));
    save.subscribe({
      next: (s) => {
        this.savedName.set(s.name);
        if (editing) {
          this.cancelEdit();
        } else {
          // Keep the rotor positions and plugboard, ready for the next setting.
          this.name = '';
          this.summary = '';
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

  private resetForm(): void {
    this.name = '';
    this.summary = '';
    this.startingPositions = 'AAA';
    this.plugboard = '';
  }
}
