import { ResourceRef, ViewContainerRef, effect, inject, resource, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CipherGateway } from '../cipher-gateway';
import type { CipherPlugin } from '../cipher-plugin';
import { CipherRegistry } from '../cipher-registry';

/** Both hosts look the same until their plug-in has loaded. They need a `loaded` member from {@link loadPlugin}. */
export const PLUGIN_HOST_TEMPLATE = `
  @if (loaded.isLoading()) {
    <p class="notice" role="status">Loading…</p>
  } @else if (loaded.error()) {
    <p class="notice" role="alert">
      This cipher couldn't be loaded. <button type="button" (click)="loaded.reload()">Try again</button>
    </p>
  } @else if (loaded.hasValue() && !loaded.value().plugin) {
    <p class="notice">Not supported in this version.</p>
  }
  <ng-container #outlet />
`;

export const PLUGIN_HOST_STYLES = `
  :host { display: block; }
  .notice { margin: 0; padding: 1rem; color: var(--muted); border: 1px dashed var(--line); border-radius: var(--radius); }
`;

/** `plugin` is `null` for an unsupported type. */
export interface LoadedPlugin {
  readonly plugin: CipherPlugin | null;
  readonly catalog?: unknown;
}

/** Loads the plug-in and the catalog for `type()`, again whenever the type changes. */
export function loadPlugin(type: () => string): ResourceRef<LoadedPlugin | undefined> {
  const registry = inject(CipherRegistry);
  const gateway = inject(CipherGateway);
  return resource({
    params: () => type(),
    loader: async ({ params }): Promise<LoadedPlugin> => {
      const plugin = await registry.resolve(params);
      return plugin ? { plugin, catalog: await firstValueFrom(gateway.catalog(params)) } : { plugin };
    },
  });
}

/** Fills `outlet` each time a plug-in has loaded, and empties it while there is none. */
export function renderPlugin(
  loaded: ResourceRef<LoadedPlugin | undefined>,
  outlet: () => ViewContainerRef | undefined,
  create: (outlet: ViewContainerRef, plugin: CipherPlugin, catalog: unknown) => void,
): void {
  effect(() => {
    const container = outlet();
    const current = loaded.hasValue() ? loaded.value() : undefined;
    untracked(() => {
      container?.clear();
      if (container && current?.plugin) {
        create(container, current.plugin, current.catalog);
      }
    });
  });
}
