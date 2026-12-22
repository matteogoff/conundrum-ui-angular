import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { CipherGateway, HttpCipherGateway } from './cipher-gateway';
import { REMOTE_MODULE_LOADER, RemoteModuleLoader } from './cipher-registry';
import { DOCS_URL } from './ui/about.component';

/**
 * Sets up cipher plug-ins for an app. Call it once, in the app's config, with the app's own `loadRemoteModule` (see
 * {@link REMOTE_MODULE_LOADER}). `docsUrl` is the address of the docs site, ending in a slash; without it the About
 * panels have no link.
 */
export function provideCipherKit(options: { loadRemoteModule: RemoteModuleLoader; docsUrl?: string }): EnvironmentProviders {
  return makeEnvironmentProviders([
    ...(options.docsUrl ? [{ provide: DOCS_URL, useValue: options.docsUrl }] : []),
    { provide: REMOTE_MODULE_LOADER, useValue: options.loadRemoteModule },
    { provide: CipherGateway, useClass: HttpCipherGateway },
  ]);
}
