import { Component } from '@angular/core';
import { Route, Routes } from '@angular/router';
import { loadRemoteModule } from '@angular-architects/native-federation';

/** Shown in place of a remote whose remoteEntry.json could not be loaded. */
@Component({
  selector: 'app-remote-unavailable',
  template: `<p class="remote-unavailable">This feature is currently unavailable. Please try again later.</p>`,
})
export class RemoteUnavailableComponent {}

/**
 * Lazily loads a federated remote's exposed `./Routes`, falling back to an
 * error page when the remote is down so the shell keeps working.
 */
function loadRemoteRoutes(remoteName: string): () => Promise<Route[]> {
  return () =>
    loadRemoteModule(remoteName, './Routes')
      .then((m) => m.remoteRoutes as Route[])
      .catch((err) => {
        console.error(`Failed to load remote '${remoteName}'`, err);
        return [{ path: '**', component: RemoteUnavailableComponent }];
      });
}

/**
 * Host (shell) routes. Each feature is a federated remote; names match
 * public/federation.manifest.json (`encryptDecrypt`, `settingsConfig`).
 */
export const appRoutes: Routes = [
  { path: 'encrypt-decrypt', loadChildren: loadRemoteRoutes('encryptDecrypt') },
  { path: 'settings-config', loadChildren: loadRemoteRoutes('settingsConfig') },
  { path: '', redirectTo: 'encrypt-decrypt', pathMatch: 'full' },
  { path: '**', redirectTo: 'encrypt-decrypt' },
];
