import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CipherApiService,
  EncodeResponse,
  EnigmaMachineSetting,
} from '@conundrum/shared-domain';

/**
 * Module 1 — Encrypt / Decrypt.
 *
 * Starter UI: choose a saved cipher setting, type a message, and encode it via
 * the API. Enigma is reciprocal, so the same action decodes. This is a working
 * skeleton wired to the shared CipherApiService — flesh out styling/validation
 * and per-user setting loading next.
 */
@Component({
  selector: 'app-encrypt-decrypt-entry',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="ed">
      <h2>Encrypt / Decrypt</h2>

      <label>
        Cipher setting
        <select [(ngModel)]="selectedId">
          <option [ngValue]="undefined">— preset (server default) —</option>
          @for (s of settings(); track s.id) {
            <option [ngValue]="s.id">{{ s.name }} ({{ s.type }})</option>
          }
        </select>
      </label>

      <label>
        Message
        <textarea [(ngModel)]="input" rows="4"
                  placeholder="Type a message to encode"></textarea>
      </label>

      <button (click)="encode()" [disabled]="busy() || !input">Encode</button>

      @if (result(); as r) {
        <div class="result">
          <strong>Output</strong>
          <pre>{{ r.output }}</pre>
          <strong>Final rotor positions</strong>
          <pre>{{ r.positions | json }}</pre>
        </div>
      }
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
    </section>
  `,
  styles: [
    `
      .ed { display: flex; flex-direction: column; gap: 0.75rem; max-width: 40rem; }
      label { display: flex; flex-direction: column; gap: 0.25rem; }
      .result { border: 1px solid #ccc; padding: 0.5rem 1rem; }
      pre { white-space: pre-wrap; }
      .error { color: #b00020; }
    `,
  ],
})
export class RemoteEntryComponent {
  private readonly api = inject(CipherApiService);

  // TODO: source from the authenticated user (userId GUID).
  selectedId: string | undefined;
  input = '';

  readonly settings = signal<EnigmaMachineSetting[]>([]);
  readonly result = signal<EncodeResponse | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.api.listSettings().subscribe({
      next: (s) => this.settings.set(s),
      error: () => this.error.set('Could not load cipher settings.'),
    });
  }

  encode(): void {
    this.busy.set(true);
    this.error.set(null);
    this.api
      .encode({ input: this.input, cipherSettingId: this.selectedId })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.busy.set(false);
        },
        error: () => {
          this.error.set('Encode failed.');
          this.busy.set(false);
        },
      });
  }
}
