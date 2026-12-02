import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CiphersRepository, describeApiError } from '@conundrum/shared-domain';
import { buildEnigmaSetting } from './enigma-setting.factory';

/**
 * Module 2 — Settings Config.
 *
 * Starter UI: define an Enigma I cipher setting (name, starting positions,
 * plugboard), save it to the document store, and manage the saved list. Writes
 * go through the shared Elf store, so the Encrypt / Decrypt remote sees changes
 * immediately. A full rotor/reflector editor and recipient assignments are
 * planned follow-ups.
 */
@Component({
  selector: 'app-settings-config-entry',
  imports: [FormsModule],
  template: `
    <section class="sc">
      <h2>Cipher Settings Config</h2>

      <fieldset>
        <legend>New Enigma I setting (rotors I-II-III, reflector B)</legend>
        <label>Name <input [(ngModel)]="name" /></label>
        <label>Summary <input [(ngModel)]="summary" /></label>
        <label>Starting positions <input [(ngModel)]="startingPositions" maxlength="3" placeholder="AAA" /></label>
        <label>Plugboard pairs <input [(ngModel)]="plugboard" placeholder="AB CD EF" /></label>
        <button (click)="saveSetting()" [disabled]="busy() || !name.trim()">
          Save setting
        </button>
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
      ul { list-style: none; padding: 0; margin: 0; }
      li { display: flex; gap: 0.5rem; align-items: baseline; padding: 0.25rem 0; }
      li button { margin-left: auto; }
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

  constructor() {
    this.repo.load().subscribe({
      error: (err) => this.error.set(describeApiError(err, 'Could not load cipher settings.')),
    });
  }

  saveSetting(): void {
    this.busy.set(true);
    this.error.set(null);
    this.savedName.set(null);
    const setting = buildEnigmaSetting({
      name: this.name,
      summary: this.summary,
      startingPositions: this.startingPositions,
      plugboard: this.plugboard,
    });
    this.repo.create(setting).subscribe({
      next: (s) => {
        this.savedName.set(s.name);
        this.name = '';
        this.summary = '';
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
      next: () => this.busy.set(false),
      error: (err) => {
        this.error.set(describeApiError(err, 'Deleting the setting failed.'));
        this.busy.set(false);
      },
    });
  }
}
