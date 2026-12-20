import { Injectable, inject } from '@angular/core';
import { CipherSettingBase, DescribedError, Message, MessagesRepository, PersistedCipher } from '@conundrum/shared-domain';
import { Observable, firstValueFrom, from, map, of, switchMap } from 'rxjs';
import { CipherGateway } from './cipher-gateway';
import type { CipherKeyStep, CipherKeysOptions, CipherPlugin } from './cipher-plugin';
import { CipherRegistry } from './cipher-registry';

/** The most keys the server takes in one request. */
const MAX_KEYS = 500;

/** Runs a machine of any type, with the help of that type's plug-in. Fails for a type that isn't supported. */
@Injectable({ providedIn: 'root' })
export class CipherRunner {
  private readonly registry = inject(CipherRegistry);
  private readonly gateway = inject(CipherGateway);

  /** Where a machine with this setting starts. */
  async start(setting: CipherSettingBase): Promise<unknown> {
    const plugin = await this.plugin(setting.type);
    return plugin.startState(setting, await firstValueFrom(this.gateway.catalog(setting.type)));
  }

  /** Presses keys on the machine `key` from `state`, in as many requests as it takes. Emits once, with every step. */
  press(key: CipherSettingBase, state: unknown, input: string, options?: CipherKeysOptions): Observable<CipherKeyStep[]> {
    return from(this.plugin(key.type)).pipe(
      switchMap((plugin) => {
        const send = (at: unknown, keys: string): Observable<CipherKeyStep[]> => {
          const now = keys.slice(0, MAX_KEYS);
          return this.gateway.keys(key.type, plugin.keysRequest(key, at, now, options)).pipe(
            map((response) => answered(plugin.readKeys(response, at), now)),
            switchMap((steps) =>
              keys.length > MAX_KEYS
                ? send(steps[steps.length - 1].state, keys.slice(MAX_KEYS)).pipe(map((more) => [...steps, ...more]))
                : of(steps),
            ),
          );
        };
        return send(state, input);
      }),
    );
  }

  private async plugin(type: string): Promise<CipherPlugin> {
    const plugin = await this.registry.resolve(type);
    if (!plugin) {
      throw new DescribedError(`${this.registry.displayName(type)} isn't supported in this version.`);
    }
    return plugin;
  }
}

/**
 * The steps, as long as there is one for every key. Fewer or more can't be laid beside what was typed, and the next
 * part of a long text would start from the wrong state.
 */
function answered(steps: CipherKeyStep[], keys: string): CipherKeyStep[] {
  if (steps.length !== keys.length) {
    throw new DescribedError("The server's answer doesn't match the keys that were sent.");
  }
  return steps;
}

/** Puts saved settings on the Messages page: the plug-in knows where the machine starts, the repository does the rest. */
@Injectable({ providedIn: 'root' })
export class MessageStarter {
  private readonly runner = inject(CipherRunner);
  private readonly messages = inject(MessagesRepository);

  /** Opens a new message on a setting, and gives its id. */
  async open(setting: PersistedCipher): Promise<string> {
    return this.messages.open(setting, await this.runner.start(setting));
  }

  /** Changes a message over to the latest version of its setting. */
  async rekey(message: Message, latest: PersistedCipher): Promise<void> {
    this.messages.rekey(message.id, latest, await this.runner.start(latest));
  }
}
