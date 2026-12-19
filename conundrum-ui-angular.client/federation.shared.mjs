import { withNativeFederation, shareAll } from '@angular-architects/native-federation/config';

/**
 * The federation config of the host and every remote. They must share exactly the same things: a project that shares
 * less bundles its own copy, and then has its own empty store or cipher registry, without any error.
 *
 * @param {string} name The federation name; a remote's is its key in federation.manifest.json.
 * @param {Record<string, string>} [exposes] What a remote exposes, e.g. `{ './Routes': './apps/…/entry.routes.ts' }`.
 */
export function federationConfig(name, exposes) {
  return withNativeFederation({
    name,
    ...(exposes && { exposes }),

    shared: {
      ...shareAll(
        { singleton: true, strictVersion: true, requiredVersion: 'auto', build: 'package' },
        {
          overrides: {
            // includeSecondaries is an opt-out of ignoreUnusedDeps, so all of
            // @angular/core is shared to prevent mismatches.
            '@angular/core': { singleton: true, strictVersion: true, requiredVersion: 'auto', build: 'package', includeSecondaries: { keepAll: true } },
          },
        },
      ),
    },

    // Workspace libraries are shared as singletons, so the host and every remote
    // see the same Elf stores and the same cipher registry.
    sharedMappings: ['@conundrum/shared-domain', '@conundrum/cipher-kit'],

    skip: [
      'rxjs/ajax',
      'rxjs/fetch',
      'rxjs/testing',
      'rxjs/webSocket',
      // Add further packages you don't need at runtime
    ],

    features: {
      denseChunking: true,
    },
  });
}
