import { Component, DestroyRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { CipherRegistry, MessageStarter } from '@conundrum/cipher-kit';
import {
  CiphersRepository,
  ClosedMessage,
  MessagesRepository,
  PersistedCipher,
  WorkspaceService,
  describeApiError,
} from '@conundrum/shared-domain';
import { MessageTabsComponent } from '../messages/message-tabs.component';
import { MessageComponent } from '../messages/message.component';
import { NewMessageComponent } from '../messages/new-message.component';
import { RestoreMessagesComponent } from '../messages/restore-messages.component';

/** How long a notice stays, and with it the chance to bring a closed message back, in milliseconds. */
const NOTICE_TIME = 8000;

/**
 * Module 1 — Messages.
 *
 * One tab per message, each started from a saved setting with its own copy of the key. The page is the same for every
 * cipher: the machine comes from the plug-in for the message's type. Messages live in this browser only.
 */
@Component({
  selector: 'app-encrypt-decrypt-entry',
  imports: [MessageComponent, MessageTabsComponent, NewMessageComponent, RestoreMessagesComponent],
  template: `
    <h2>Messages</h2>
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    @if (workspace.saveFailed()) {
      <p class="error" role="alert">This browser has no room to keep your messages. Close some of them.</p>
    }
    @if (workspace.ready()) {
      <app-restore-messages [paused]="settling()" />
      <app-message-tabs
        [messages]="messages.messages()"
        [activeId]="messages.active()?.id"
        [stale]="messages.stale()"
        [adding]="choosing()"
        (choose)="messages.setActive($event)"
        (closeTab)="close($event)"
        (add)="choosing.set(!choosing())"
      />
      @if (choosing()) {
        <app-new-message [lastId]="messages.lastSettingId()" [disabled]="starting()" (pick)="start($event)" />
      }
      @for (message of shown(); track message.id) {
        <app-message [message]="message" (poppedOut)="onPoppedOut($event)" />
      } @empty {
        @if (!choosing()) {
          <div class="empty">
            <p>No messages are open. A message starts from a saved setting and keeps its own copy of the key.</p>
            <button type="button" (click)="choosing.set(true)">Start a message</button>
          </div>
        }
      }
    } @else if (workspace.openFailed()) {
      <div class="empty">
        <p class="error" role="alert">
          Your messages couldn't be read from this browser's storage. Check that the site is allowed to keep data.
        </p>
        <button type="button" (click)="workspace.retry()">Try again</button>
      </div>
    } @else {
      <p class="hint">Loading your messages…</p>
    }
    <div class="toasts">
      @if (closed(); as last) {
        <div class="toast" role="status">
          Closed “{{ last.message.title }}”. <button type="button" (click)="reopen(last)">Undo</button>
        </div>
      }
      @if (moved(); as title) {
        <div class="toast" role="status">
          Moved “{{ title }}” to a new window. If none opened, it will be under “Restore messages…”.
        </div>
      }
    </div>
  `,
  styles: `
    h2 { margin: 0 0 1rem; }
    app-new-message { display: block; margin: 1rem 0; max-width: 46rem; }
    .empty { padding: 3rem 1rem; text-align: center; color: var(--muted); }
    .empty button { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
    .hint { color: var(--muted); }
    .error { color: var(--err); }
    .toasts { position: fixed; left: 50%; bottom: 24px; z-index: 30; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 0.5rem; }
    .toast { display: flex; align-items: center; gap: 0.75rem; padding: 10px 16px; background: var(--panel-3); border: 1px solid var(--line); border-radius: 10px; }
  `,
})
export class RemoteEntryComponent {
  protected readonly messages = inject(MessagesRepository);
  protected readonly workspace = inject(WorkspaceService);
  private readonly starter = inject(MessageStarter);

  protected readonly choosing = signal(false);
  /** While a new message waits for where its machine starts. */
  protected readonly starting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly closed = signal<ClosedMessage | null>(null);
  /** The title of the message that was just popped out. */
  protected readonly moved = signal<string | null>(null);
  /** While a popped-out message's window has the time to claim its workspace. Until then it looks like a closed one. */
  protected readonly settling = signal(false);

  private readonly restore = viewChild(RestoreMessagesComponent);

  /** The active message as a list, so that every message gets a component of its own. */
  protected readonly shown = computed(() => {
    const active = this.messages.active();
    return active ? [active] : [];
  });

  private undoTimer?: ReturnType<typeof setTimeout>;
  private movedTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    const ciphers = inject(CiphersRepository);
    const registry = inject(CipherRegistry);
    ciphers.load().subscribe({ error: (err) => this.error.set(describeApiError(err, 'Could not load cipher settings.')) });
    // The list of settings to start from needs their plug-ins, to describe them and to know which can be used.
    effect(() => {
      for (const type of new Set(ciphers.ciphers().map((s) => s.type))) {
        registry.resolve(type).catch((err) => this.error.set(describeApiError(err, 'Could not load the cipher types.')));
      }
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.undoTimer);
      clearTimeout(this.movedTimer);
    });
  }

  protected async start(setting: PersistedCipher): Promise<void> {
    if (this.starting()) {
      return; // a second click, before the first message is there
    }
    this.starting.set(true);
    this.error.set(null);
    try {
      await this.starter.open(setting);
      this.choosing.set(false);
    } catch (err) {
      this.error.set(describeApiError(err, 'Starting the message failed.'));
    } finally {
      this.starting.set(false);
    }
  }

  protected close(id: string): void {
    this.closed.set(this.messages.close(id));
    clearTimeout(this.undoTimer);
    this.undoTimer = setTimeout(() => this.closed.set(null), NOTICE_TIME);
  }

  protected reopen(closed: ClosedMessage): void {
    this.messages.restore(closed);
    this.closed.set(null);
  }

  /**
   * The page can't tell whether the browser opened the window. If it didn't, the message is in a workspace that no
   * tab has open, so list it once a window has had the time to claim it, and not before.
   */
  protected onPoppedOut(title: string): void {
    this.moved.set(title);
    this.settling.set(true);
    clearTimeout(this.movedTimer);
    this.movedTimer = setTimeout(() => {
      this.moved.set(null);
      this.settling.set(false);
      this.restore()?.refresh();
    }, NOTICE_TIME);
  }
}
