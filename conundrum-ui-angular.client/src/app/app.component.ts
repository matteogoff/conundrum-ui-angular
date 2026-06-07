import { Component } from '@angular/core';
import { Router } from '@angular/router';

interface PageLink {
  name: string;
  route: string;
}

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
  standalone: false,
})
export class AppComponent {
  title = 'Conundrum';

  // Each link routes to a federated remote (see app-routing.module.ts).
  pageLinks: PageLink[] = [
    { name: 'Encrypt / Decrypt', route: '/encrypt-decrypt' },
    { name: 'Settings Config', route: '/settings-config' },
  ];

  constructor(private router: Router) {}

  navigateTo(route: string) {
    this.router.navigate([route]);
  }
}
