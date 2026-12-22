import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { CipherPlugin, CipherPluginModule } from './cipher-plugin';

/** A cipher type the server supports, from `GET /api/v2/ciphers`. */
export interface CipherTypeDescriptor {
  /** The `type` of its settings and the `{type}` of its routes. */
  readonly type: string;
  readonly displayName: string;
  /** One sentence on what the cipher is, for a list of types. */
  readonly description: string;
  /** The federation remote that exposes its plug-in. */
  readonly remote: string;
  /** Whether encrypting the ciphertext again gives the plaintext. */
  readonly reciprocal: boolean;
}

/** `unsupported`: the server doesn't list the type, or this build can't load its remote. */
export type CipherTypeStatus = 'loading' | 'ready' | 'unsupported';

export type RemoteModuleLoader = (remoteName: string, exposedModule: string) => Promise<unknown>;

/**
 * How to load a federated module. The app passes in its own `loadRemoteModule`: the federation runtime keeps its
 * state in module scope, so a copy bundled with this library would never hear about the host's `initFederation`.
 */
export const REMOTE_MODULE_LOADER = new InjectionToken<RemoteModuleLoader>('REMOTE_MODULE_LOADER');

/**
 * Finds the plug-in for a cipher type: asks the server which remote has it, loads that remote and keeps the result.
 * A type that can't be loaded is `unsupported`, never an error, so one broken remote doesn't take a page down.
 */
@Injectable({ providedIn: 'root' })
export class CipherRegistry {
  private readonly http = inject(HttpClient);
  private readonly loadModule = inject(REMOTE_MODULE_LOADER);

  private list?: Promise<readonly CipherTypeDescriptor[]>;
  private readonly resolving = new Map<string, Promise<CipherPlugin | null>>();

  private readonly descriptors = signal<readonly CipherTypeDescriptor[]>([]);
  /** Settled types; `null` is unsupported. */
  private readonly settled = signal<ReadonlyMap<string, CipherPlugin | null>>(new Map());

  /** The types the server supports; empty until {@link load} has finished. */
  readonly types = this.descriptors.asReadonly();

  /** Loads the type list. One request, however often it's called; a failed one is retried by the next call. */
  load(): Promise<readonly CipherTypeDescriptor[]> {
    this.list ??= firstValueFrom(this.http.get<CipherTypeDescriptor[]>('/api/v2/ciphers')).then(
      (types) => {
        this.descriptors.set(types);
        return types;
      },
      (error: unknown) => {
        this.list = undefined;
        throw error;
      },
    );
    return this.list;
  }

  /**
   * The plug-in for `type`, or `null` when it's unsupported.
   * Rejects only when the type list itself can't be loaded.
   */
  resolve(type: string): Promise<CipherPlugin | null> {
    let plugin = this.resolving.get(type);
    if (!plugin) {
      plugin = this.find(type).then(
        (found) => {
          this.settled.update((settled) => new Map(settled).set(type, found));
          return found;
        },
        (error: unknown) => {
          this.resolving.delete(type);
          throw error;
        },
      );
      this.resolving.set(type, plugin);
    }
    return plugin;
  }

  /** The plug-in for `type` if it has been resolved. Reads a signal, so templates follow it. */
  plugin(type: string): CipherPlugin | undefined {
    return this.settled().get(type) ?? undefined;
  }

  /** Where `type` has got to. Reads a signal, so templates follow it. */
  status(type: string): CipherTypeStatus {
    const plugin = this.settled().get(type);
    if (plugin === null) {
      return 'unsupported';
    }
    return plugin ? 'ready' : 'loading';
  }

  /** What the server says about a type, once the list has loaded. */
  descriptor(type: string): CipherTypeDescriptor | undefined {
    return this.descriptors().find((d) => d.type === type);
  }

  /** The type's display name, or its id when the server doesn't list it. */
  displayName(type: string): string {
    return this.descriptor(type)?.displayName ?? type;
  }

  private async find(type: string): Promise<CipherPlugin | null> {
    const descriptor = (await this.load()).find((d) => d.type === type);
    if (!descriptor) {
      return null;
    }
    try {
      const { plugin } = (await this.loadModule(descriptor.remote, './Plugin')) as CipherPluginModule;
      if (plugin?.type !== type) {
        throw new Error(`Its plug-in is for '${plugin?.type}', not '${type}'.`);
      }
      return plugin;
    } catch (error) {
      console.error(`Failed to load the '${type}' plug-in from remote '${descriptor.remote}'`, error);
      return null;
    }
  }
}
