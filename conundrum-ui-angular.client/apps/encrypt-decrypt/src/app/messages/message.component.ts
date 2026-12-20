import { Component, computed, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CipherMachineHostComponent, MessageStarter, SegmentedComponent, isForMachine } from '@conundrum/cipher-kit';
import { Message, MessagesRepository, PersistedCipher, WorkspaceService, describeApiError, isLocked } from '@conundrum/shared-domain';
import { KeyQueue } from './key-queue';
import { PastePanelComponent } from './paste-panel.component';
import { TapeComponent } from './tape.component';

/** One message: the machine from its cipher's plug-in, and around it everything that is the same for every cipher. */
@Component({
  selector: 'app-message',
  imports: [CipherMachineHostComponent, PastePanelComponent, RouterLink, SegmentedComponent, TapeComponent],
  host: { role: 'tabpanel', '[attr.aria-label]': 'message().title', '(document:keydown)': 'onKeyDown($event)' },
  template: `
    <div class="toolbar">
      <input #title aria-label="Message title" [value]="message().title" (change)="rename(title)" />
      <small>
        Started from “{{ message().source.name }}”. Keys are changed in <a routerLink="/settings-config">Settings</a>.
      </small>
      <cipher-segmented label="How to enter the message" [options]="modes" [value]="mode()" (valueChange)="mode.set($event)" />
      <button type="button" [disabled]="!message().tape.input" title="Turns the machine back and keeps the tape" (click)="messages.reset(message().id)">Reset to start</button>
      <button type="button" title="Moves this message to a window of its own" (click)="popOut()">Pop out</button>
    </div>

    @if (stale(); as setting) {
      <div class="banner" role="status">
        @if (setting.latest; as latest) {
          “{{ setting.name }}” was edited after this message took its copy.
          <button type="button" [disabled]="rekeying()" (click)="rekey(latest)">Re-key this message</button>
          <button type="button" (click)="messages.keepKey(message().id)">Keep my copy</button>
        } @else {
          “{{ setting.name }}” was deleted. This message keeps its copy.
        }
      </div>
    }
    @if (queue.failure(message()); as reason) {
      <div class="banner error" role="alert">
        {{ reason }} The grey letters on the tape haven't been typed.
        <button type="button" (click)="queue.retry(message())">Try again</button>
      </div>
    }
    @if (error()) {
      <div class="banner error" role="alert">{{ error() }}</div>
    }

    <div class="columns">
      <div>
        <p>
          @if (locked()) {
            The start is locked after the first letter. Clear the message to change it.
          } @else {
            Set the start now if this message needs its own. It locks with the first letter.
          }
        </p>
        <cipher-machine-host
          [message]="message()"
          [locked]="locked()"
          [typing]="mode() === 'keys'"
          (press)="messages.type(message().id, $event)"
          (setStart)="messages.setStart(message().id, $event)"
          (procedureChange)="messages.setProcedure(message().id, $event)"
        />
      </div>
      <div class="side">
        @if (mode() === 'paste') {
          <app-paste-panel [message]="message()" />
        }
        <app-tape [message]="message()" (undo)="messages.undo(message().id)" (clear)="messages.clear(message().id)" />
      </div>
    </div>
  `,
  styles: `
    :host { display: flex; flex-direction: column; gap: 0.75rem; }
    .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; padding: 10px 14px; background: var(--panel); border: 1px solid var(--line); border-top: 0; border-radius: 0 0 var(--radius) var(--radius); }
    input { width: 16rem; font-weight: 600; background: transparent; border-color: transparent; text-overflow: ellipsis; }
    input:is(:hover, :focus) { background: var(--bg); border-color: var(--line); }
    small { flex: 1; min-width: 12rem; color: var(--muted); }
    .banner { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 10px 14px; background: var(--panel); border: 1px solid var(--amber); border-radius: 10px; }
    .banner.error { border-color: var(--err); }
    .columns { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 400px); gap: 1rem; align-items: start; }
    .side { position: sticky; top: 72px; display: flex; flex-direction: column; gap: 1rem; }
    p { margin: 0 0 0.5rem; text-align: center; font-size: 12.5px; color: var(--muted); }
    @media (max-width: 1000px) {
      .columns { grid-template-columns: minmax(0, 1fr); }
      .side { position: static; }
    }
  `,
})
export class MessageComponent {
  protected readonly messages = inject(MessagesRepository);
  protected readonly queue = inject(KeyQueue);
  private readonly starter = inject(MessageStarter);
  private readonly workspace = inject(WorkspaceService);

  readonly message = input.required<Message>();
  /** The message was moved to a workspace of its own, for a new window. Carries its title. */
  readonly poppedOut = output<string>();

  protected readonly modes = [
    { value: 'keys' as const, name: 'Keyboard' },
    { value: 'paste' as const, name: 'Paste message' },
  ];
  protected readonly mode = signal<'keys' | 'paste'>('keys');
  protected readonly error = signal<string | null>(null);
  /** While the new key's start is on its way. */
  protected readonly rekeying = signal(false);
  protected readonly locked = computed(() => isLocked(this.message()));
  protected readonly stale = computed(() => this.messages.stale().get(this.message().id));

  protected onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Backspace' && this.mode() === 'keys' && isForMachine(event)) {
      event.preventDefault();
      this.messages.undo(this.message().id);
    }
  }

  protected rename(field: HTMLInputElement): void {
    this.messages.rename(this.message().id, field.value);
    field.value = field.value.trim() || this.message().title; // a message always has a title
  }

  protected async rekey(latest: PersistedCipher): Promise<void> {
    if (this.rekeying()) {
      return; // a second click would mark the tape twice
    }
    this.rekeying.set(true);
    this.error.set(null);
    try {
      await this.starter.rekey(this.message(), latest);
    } catch (err) {
      this.error.set(describeApiError(err, 'Re-keying the message failed.'));
    } finally {
      this.rekeying.set(false);
    }
  }

  protected popOut(): void {
    const { id, title } = this.message();
    const wsId = this.workspace.popOut(id);
    if (wsId) {
      this.workspace.openWindow(wsId);
      this.poppedOut.emit(title);
    }
  }
}
