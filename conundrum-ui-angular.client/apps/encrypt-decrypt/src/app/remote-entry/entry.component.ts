import { Component, inject, signal } from '@angular/core';
import { JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  CipherApiService,
  CiphersRepository,
  EncodeResponse,
  describeApiError,
} from '@conundrum/shared-domain';

/**
 * Module 1 — Encrypt / Decrypt.
 *
 * Choose a stored cipher setting, type a message, and encode it via the API.
 * Enigma is reciprocal, so encoding the output again (with the same setting)
 * decodes it. The setting list and selection live in the shared Elf store, so
 * settings saved in the Settings Config remote appear here without a reload.
 */
@Component({
  selector: 'app-encrypt-decrypt-entry',
  imports: [FormsModule, JsonPipe],
  template: `
    <section class="ed">
      <h2>Encrypt / Decrypt</h2>

      <label>
        Cipher setting
        <select [ngModel]="repo.activeId() ?? null" (ngModelChange)="repo.setActive($event)">
          <option [ngValue]="null">— preset (server default) —</option>
          @for (s of repo.ciphers(); track s.id) {
            <option [ngValue]="s.id">{{ s.name }} ({{ s.type }})</option>
          }
        </select>
      </label>
      @if (repo.status().value === 'pending') {
        <p class="hint">Loading cipher settings…</p>
      }

      <label>
        Message
        <textarea [(ngModel)]="input" rows="4"
                  placeholder="Type a message to encode (letters, plus the setting's bypass characters)"></textarea>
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
      button { align-self: start; }
      .result { border: 1px solid var(--line); border-radius: var(--radius); background: var(--panel); padding: 0.5rem 1rem; }
      pre { white-space: pre-wrap; font-family: var(--mono); color: var(--amber); }
      .hint { color: var(--muted); }
      .error { color: var(--err); }
    `,
  ],
})
export class RemoteEntryComponent {
  private readonly api = inject(CipherApiService);
  protected readonly repo = inject(CiphersRepository);

  input = '';

  readonly result = signal<EncodeResponse | null>(null);
  readonly busy = signal(false);
  readonly error = signal<string | null>(null);

  constructor() {
    this.repo.load().subscribe({
      error: (err) => this.error.set(describeApiError(err, 'Could not load cipher settings.')),
    });
  }

  encode(): void {
    this.busy.set(true);
    this.error.set(null);
    this.api
      .encode({ input: this.input, cipherSettingId: this.repo.active()?.id })
      .subscribe({
        next: (r) => {
          this.result.set(r);
          this.busy.set(false);
        },
        error: (err) => {
          this.error.set(describeApiError(err, 'Encode failed.'));
          this.busy.set(false);
        },
      });
  }
}
