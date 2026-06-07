import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

/**
 * Host (shell) routes. Each feature is a federated remote, loaded lazily from
 * its exposed `./Routes` entry point. Remote names match
 * module-federation.config.ts (`encryptDecrypt`, `settingsConfig`).
 */
const routes: Routes = [
  {
    path: 'encrypt-decrypt',
    loadChildren: () =>
      import('encryptDecrypt/Routes').then((m) => m.remoteRoutes),
  },
  {
    path: 'settings-config',
    loadChildren: () =>
      import('settingsConfig/Routes').then((m) => m.remoteRoutes),
  },
  { path: '', redirectTo: 'encrypt-decrypt', pathMatch: 'full' },
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
