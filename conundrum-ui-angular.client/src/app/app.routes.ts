import { Component, inject } from '@angular/core';
import { Route, Routes } from '@angular/router';
import { MsalGuard } from '@azure/msal-angular';
import { REMOTE_MODULE_LOADER } from '@conundrum/cipher-kit';

/** Shown in place of a remote whose remoteEntry.json could not be loaded. */
@Component({
  selector: 'app-remote-unavailable',
  template: `<p class="remote-unavailable">This feature is currently unavailable. Please try again later.</p>`,
})
export class RemoteUnavailableComponent {}

/**
 * Lazily loads a federated remote's exposed `./Routes`, falling back to an
 * error page when the remote is down so the shell keeps working. The loader
 * is the one the app config hands to `provideCipherKit`: the router calls
 * this in an injection context.
 */
function loadRemoteRoutes(remoteName: string): () => Promise<Route[]> {
  return () =>
    inject(REMOTE_MODULE_LOADER)(remoteName, './Routes')
      .then((m) => (m as { remoteRoutes: Route[] }).remoteRoutes)
      .catch((err) => {
        console.error(`Failed to load remote '${remoteName}'`, err);
        return [{ path: '**', component: RemoteUnavailableComponent }];
      });
}

/**
 * Host (shell) routes. Each page is a federated remote; names match
 * public/federation.manifest.json (`encryptDecrypt`, `settingsConfig`). Both call
 * the API, so MsalGuard signs the user in (full-page redirect) before they load.
 * The cipher remotes have no route: the pages load them through CipherRegistry.
 */
export const appRoutes: Routes = [
  { path: 'encrypt-decrypt', canActivate: [MsalGuard], loadChildren: loadRemoteRoutes('encryptDecrypt') },
  { path: 'settings-config', canActivate: [MsalGuard], loadChildren: loadRemoteRoutes('settingsConfig') },
  { path: '', redirectTo: 'encrypt-decrypt', pathMatch: 'full' },
  { path: '**', redirectTo: 'encrypt-decrypt' },
];
