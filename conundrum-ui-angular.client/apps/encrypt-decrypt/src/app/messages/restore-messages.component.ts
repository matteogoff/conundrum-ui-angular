import { DatePipe } from '@angular/common';
import { Component, inject, input, signal } from '@angular/core';
import { ClosedWorkspace, WorkspaceService } from '@conundrum/shared-domain';

/**
 * Gets back the messages of browser tabs that are no longer open. Shows nothing when there are none. Other tabs come
 * and go, so it looks again whenever this window gets the focus back.
 */
@Component({
  selector: 'app-restore-messages',
  imports: [DatePipe],
  host: { '(window:focus)': 'onFocus()' },
  template: `
    @if (closed().length) {
      <details>
        <summary>Restore messages…</summary>
        <ul>
          @for (w of closed(); track w.wsId) {
            <li>
              <span>{{ w.titles.join(', ') }} <small>{{ w.updatedAt | date: 'd MMM, HH:mm' }}</small></span>
              <button type="button" (click)="bringHere(w)">Bring here</button>
              <button type="button" (click)="openWindow(w)">Open in a new window</button>
            </li>
          }
        </ul>
      </details>
    }
  `,
  styles: `
    details { margin-bottom: 0.75rem; color: var(--muted); }
    summary { cursor: pointer; }
    ul { display: flex; flex-direction: column; gap: 6px; margin: 0.5rem 0 0; padding: 0; list-style: none; }
    li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
    span { color: var(--text); }
    small { color: var(--muted); }
    button { padding: 3px 10px; font-size: 12px; }
  `,
})
export class RestoreMessagesComponent {
  private readonly workspace = inject(WorkspaceService);

  /** Holds off looking again on focus, while a workspace that is on its way to a new window would look closed. */
  readonly paused = input(false);

  protected readonly closed = signal<readonly ClosedWorkspace[]>([]);

  constructor() {
    this.refresh();
  }

  protected async bringHere({ wsId }: ClosedWorkspace): Promise<void> {
    await this.workspace.bringHere(wsId);
    await this.refresh();
  }

  protected openWindow({ wsId }: ClosedWorkspace): void {
    this.workspace.openWindow(wsId);
    this.closed.update((closed) => closed.filter((w) => w.wsId !== wsId));
  }

  /** Reads the list again. Keeps the one it has if the browser's storage can't be read. */
  async refresh(): Promise<void> {
    try {
      this.closed.set(await this.workspace.closed());
    } catch {
      // The page says so when a save fails; a list that is a little old needs no notice of its own.
    }
  }

  protected onFocus(): void {
    if (!this.paused()) {
      this.refresh();
    }
  }
}
