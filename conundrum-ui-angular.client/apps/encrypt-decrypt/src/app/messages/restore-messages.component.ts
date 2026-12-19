import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ClosedWorkspace, WorkspaceService } from '@conundrum/shared-domain';

/** Gets back the messages of browser tabs that are no longer open. Shows nothing when there are none. */
@Component({
  selector: 'app-restore-messages',
  imports: [DatePipe],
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

  private async refresh(): Promise<void> {
    this.closed.set(await this.workspace.closed());
  }
}
