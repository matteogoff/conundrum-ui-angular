import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { CiphersRepository } from '@conundrum/shared-domain';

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

  // Shared with the remotes: selecting a setting in Encrypt / Decrypt updates this badge.
  protected readonly ciphers = inject(CiphersRepository);

  // Each link routes to a federated remote (see app.routes.ts).
  pageLinks: PageLink[] = [
    { name: 'Encrypt / Decrypt', route: '/encrypt-decrypt' },
    { name: 'Settings Config', route: '/settings-config' },
  ];
}
