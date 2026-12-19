import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MsalBroadcastService, MsalService } from '@azure/msal-angular';
import { AccountInfo, InteractionStatus } from '@azure/msal-browser';
import { MessagesRepository, SettingDraftRepository, WorkspaceService } from '@conundrum/shared-domain';
import { filter } from 'rxjs';

interface PageLink {
  name: string;
  route: string;
}

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  title = 'Conundrum';

  // Shared with the remotes: the Messages page changes it.
  protected readonly messages = inject(MessagesRepository);

  private readonly auth = inject(MsalService);
  private readonly drafts = inject(SettingDraftRepository);
  private readonly workspace = inject(WorkspaceService);

  /** The signed-in Microsoft account, once sign-in has finished. */
  protected readonly account = signal<AccountInfo | null>(null);

  // Each link routes to a federated remote (see app.routes.ts).
  pageLinks: PageLink[] = [
    { name: 'Messages', route: '/encrypt-decrypt' },
    { name: 'Settings', route: '/settings-config' },
  ];

  constructor() {
    // Completes a sign-in redirect (and initializes MSAL) wherever the browser lands.
    this.auth.handleRedirectObservable().pipe(takeUntilDestroyed()).subscribe();
    inject(MsalBroadcastService)
      .inProgress$.pipe(
        filter((status) => status === InteractionStatus.None),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.syncAccount());
  }

  signOut(): void {
    // The unsaved setting belongs to this user; don't carry it over to the next one. Messages are kept per account.
    this.drafts.set(null);
    this.auth.logoutRedirect().subscribe();
  }

  /** The interceptor gets tokens for the active account, so make sure there is one. */
  private syncAccount(): void {
    const instance = this.auth.instance;
    let active = instance.getActiveAccount();
    if (!active) {
      active = instance.getAllAccounts()[0] ?? null;
      if (active) {
        instance.setActiveAccount(active);
      }
    }
    this.account.set(active);
    if (active) {
      this.workspace.open(active.homeAccountId);
    }
  }
}
