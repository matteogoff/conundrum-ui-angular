import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CipherApiService,
  EnigmaMachineSetting,
  CipherAssignment,
} from '@conundrum/shared-domain';

/**
 * Module 2 — Settings Config.
 *
 * Starter UI: define an Enigma cipher setting (rotors / reflector / plugboard),
 * save it, then assign it to a recipient for a time range. The assignment is
 * stored in a dedicated "Assignments" collection (owner + recipient + window),
 * decoupled from the reusable cipher config.
 *
 * This is a working skeleton wired to the shared CipherApiService — the rotor /
 * plugboard editors are intentionally minimal and meant to be expanded.
 */
@Component({
  selector: 'app-settings-config-entry',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="sc">
      <h2>Cipher Settings Config</h2>

      <fieldset>
        <legend>Setting</legend>
        <label>Name <input [(ngModel)]="name" /></label>
        <label>Summary <input [(ngModel)]="summary" /></label>
        <button (click)="saveSetting()" [disabled]="busy() || !name">
          Save setting
        </button>
        @if (savedSettingId()) {
          <p class="ok">Saved: {{ savedSettingId() }}</p>
        }
      </fieldset>

      <fieldset [disabled]="!savedSettingId()">
        <legend>Assign to recipient</legend>
        <label>Recipient userId <input [(ngModel)]="recipientUserId" /></label>
        <label>Valid from <input type="datetime-local" [(ngModel)]="validFrom" /></label>
        <label>Valid to <input type="datetime-local" [(ngModel)]="validTo" /></label>
        <button (click)="assign()" [disabled]="busy() || !recipientUserId">
          Assign
        </button>
        @if (assignmentId()) {
          <p class="ok">Assignment created: {{ assignmentId() }}</p>
        }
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
      .ok { color: #1b5e20; }
      .error { color: #b00020; }
    `,
  ],
})
export class RemoteEntryComponent {
  private readonly api = inject(CipherApiService);

  // TODO: source ownerUserId from the authenticated user (userId GUID).
  ownerUserId = '00000000-0000-0000-0000-000000000000';

  name = '';
  summary = '';
  recipientUserId = '';
  validFrom = '';
  validTo = '';

  readonly savedSettingId = signal<string | null>(null);
  readonly assignmentId = signal<string | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  saveSetting(): void {
    this.busy.set(true);
    this.error.set(null);
    const setting: EnigmaMachineSetting = {
      date: new Date().toISOString().slice(0, 10),
      type: 'Enigma',
      name: this.name,
      summary: this.summary || undefined,
      bypassCharacters: ' -',
      // Minimal starter config — replace with a full rotor/plugboard editor.
      rotors: [
        {
          name: 'I',
          startingPosition: 'A',
          position: 0,
          ringSetting: 0,
          map: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ',
          notches: 'Q',
        },
      ],
      reflector: { name: 'B', map: 'YRUHQSLDPXNGOKMIEBFZCWVJAT' },
      plugboard: {},
    };
    this.api.createSetting(setting).subscribe({
      next: (s) => {
        this.savedSettingId.set(s.id ?? null);
        this.busy.set(false);
      },
      error: () => {
        this.error.set('Saving the setting failed.');
        this.busy.set(false);
      },
    });
  }

  assign(): void {
    const cipherSettingId = this.savedSettingId();
    if (!cipherSettingId) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    const assignment: CipherAssignment = {
      ownerUserId: this.ownerUserId,
      recipientUserId: this.recipientUserId,
      cipherSettingId,
      validFrom: new Date(this.validFrom).toISOString(),
      validTo: new Date(this.validTo).toISOString(),
    };
    this.api.createAssignment(assignment).subscribe({
      next: (a) => {
        this.assignmentId.set(a.id ?? null);
        this.busy.set(false);
      },
      error: () => {
        this.error.set('Creating the assignment failed.');
        this.busy.set(false);
      },
    });
  }
}
