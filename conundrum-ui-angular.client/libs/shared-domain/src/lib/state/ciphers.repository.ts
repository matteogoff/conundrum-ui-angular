import { DestroyRef, Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { createStore } from '@ngneat/elf';
import {
  addEntities,
  deleteEntities,
  selectAllEntities,
  setEntities,
  upsertEntities,
  withEntities,
} from '@ngneat/elf-entities';
import {
  createRequestsCacheOperator,
  createRequestsStatusOperator,
  selectRequestStatus,
  updateRequestCache,
  updateRequestStatus,
  withRequestsCache,
  withRequestsStatus,
} from '@ngneat/elf-requests';
import { Observable, identity, tap } from 'rxjs';
import { CipherSettingBase, PersistedCipher } from '../models/cipher-setting';
import { CipherApiService } from '../services/cipher-api.service';

/**
 * The cipher settings store, for settings of every type. It lives at module scope, and
 * `@conundrum/shared-domain` plus `@ngneat/elf*` are federation singletons,
 * so the host and every remote share this one instance.
 */
export const ciphersStore = createStore(
  { name: 'ciphers' },
  withEntities<PersistedCipher>(),
  withRequestsStatus<'ciphers'>(),
  withRequestsCache<'ciphers'>(),
);

const trackRequestStatus = createRequestsStatusOperator(ciphersStore);
const skipWhileCached = createRequestsCacheOperator(ciphersStore);

/** What a browser tab tells the others after it saved or deleted a setting. */
type SettingNotice = { type: 'setting-saved' | 'setting-deleted'; id: string };

/**
 * Facade over {@link ciphersStore} that keeps it in sync with the API, and with what the user does in other tabs of
 * this browser. Exposes both observables and signals for templates.
 */
@Injectable({ providedIn: 'root' })
export class CiphersRepository {
  private readonly api = inject(CipherApiService);
  private readonly tabs = new BroadcastChannel('conundrum');

  readonly ciphers$ = ciphersStore.pipe(selectAllEntities());
  readonly status$ = ciphersStore.pipe(selectRequestStatus('ciphers'));

  readonly ciphers = toSignal(this.ciphers$, { initialValue: [] as PersistedCipher[] });
  readonly status = toSignal(this.status$, { requireSync: true });

  constructor() {
    this.tabs.onmessage = ({ data }: MessageEvent<SettingNotice>) => this.onNotice(data);
    inject(DestroyRef).onDestroy(() => this.tabs.close());
  }

  /**
   * Loads the settings list. Served from the store once loaded unless `force` is set.
   */
  load(force = false): Observable<PersistedCipher[]> {
    return this.api.listSettings().pipe(
      tap((list) =>
        ciphersStore.update(
          setEntities(list),
          updateRequestStatus('ciphers', 'success'),
          updateRequestCache('ciphers'),
        ),
      ),
      trackRequestStatus('ciphers'),
      force ? identity : skipWhileCached('ciphers'),
    );
  }

  /** Gets the latest version of one setting, e.g. after it was saved somewhere else. */
  refresh(id: string): Observable<PersistedCipher> {
    return this.api.getSetting(id).pipe(
      tap((latest) => ciphersStore.update(upsertEntities(latest))),
    );
  }

  create(setting: CipherSettingBase): Observable<PersistedCipher> {
    return this.api.createSetting(setting).pipe(
      tap((created) => {
        ciphersStore.update(addEntities(created));
        this.tell({ type: 'setting-saved', id: created.id });
      }),
    );
  }

  update(setting: PersistedCipher): Observable<PersistedCipher> {
    return this.api.updateSetting(setting).pipe(
      tap((updated) => {
        ciphersStore.update(upsertEntities(updated));
        this.tell({ type: 'setting-saved', id: updated.id });
      }),
    );
  }

  remove(id: string): Observable<void> {
    return this.api.deleteSetting(id).pipe(
      tap(() => {
        ciphersStore.update(deleteEntities(id));
        this.tell({ type: 'setting-deleted', id });
      }),
    );
  }

  private tell(notice: SettingNotice): void {
    this.tabs.postMessage(notice);
  }

  private onNotice({ type, id }: SettingNotice): void {
    if (this.status().value !== 'success') {
      return; // the list will be up to date when it loads
    }
    if (type === 'setting-deleted') {
      ciphersStore.update(deleteEntities(id));
    } else {
      // Not found when the other tab is signed in with another account; then it's not for this one.
      this.refresh(id).subscribe({ error: () => undefined });
    }
  }
}
