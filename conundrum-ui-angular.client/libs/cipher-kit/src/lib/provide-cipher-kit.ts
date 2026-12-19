import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { CipherGateway, HttpCipherGateway } from './cipher-gateway';
import { REMOTE_MODULE_LOADER, RemoteModuleLoader } from './cipher-registry';

/**
 * Sets up cipher plug-ins for an app. Call it once, in the app's config, with the app's own `loadRemoteModule` (see
 * {@link REMOTE_MODULE_LOADER}).
 */
export function provideCipherKit(options: { loadRemoteModule: RemoteModuleLoader }): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: REMOTE_MODULE_LOADER, useValue: options.loadRemoteModule },
    { provide: CipherGateway, useClass: HttpCipherGateway },
  ]);
}
