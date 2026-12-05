import { Component, OnInit } from '@angular/core';
import { broadcastResponseToMainFrame } from '@azure/msal-browser/redirect-bridge';

/**
 * MSAL's redirect bridge, bootstrapped on its own for `/redirect` (see bootstrap.ts).
 * It must not load the app, its config or MSAL itself: it only hands Entra's
 * response back to the page that started sign-in.
 */
@Component({
  selector: 'app-root',
  template: `<p>Signing in…</p>`,
})
export class RedirectComponent implements OnInit {
  ngOnInit(): void {
    broadcastResponseToMainFrame().catch((error: unknown) =>
      console.error('Could not complete sign-in', error),
    );
  }
}
