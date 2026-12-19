import { ApplicationConfig, inject, provideAppInitializer, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { loadRemoteModule } from '@angular-architects/native-federation';
import { provideCipherKit } from '@conundrum/cipher-kit';
import { WorkspaceService } from '@conundrum/shared-domain';
import { appRoutes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(appRoutes),
    provideHttpClient(withFetch()),
    provideCipherKit({ loadRemoteModule }),
    // In the app, the host does this once it knows who is signed in.
    provideAppInitializer(() => inject(WorkspaceService).open('standalone')),
  ],
};
