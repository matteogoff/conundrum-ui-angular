import { Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { createStore, select } from '@ngneat/elf';
import {
  addEntities,
  deleteEntities,
  selectActiveEntity,
  selectActiveId,
  selectAllEntities,
  setActiveId,
  setEntities,
  upsertEntities,
  withActiveId,
  withEntities,
} from '@ngneat/elf-entities';
import { localStorageStrategy, persistState } from '@ngneat/elf-persist-state';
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
  withActiveId(),
  withRequestsStatus<'ciphers'>(),
  withRequestsCache<'ciphers'>(),
);

const trackRequestStatus = createRequestsStatusOperator(ciphersStore);
const skipWhileCached = createRequestsCacheOperator(ciphersStore);

// Only the selected setting survives reloads; the list always comes from the API.
persistState(ciphersStore, {
  key: 'conundrum.ciphers',
  storage: localStorageStrategy,
  source: (store) => store.pipe(select((state) => ({ activeId: state.activeId }))),
});

/**
 * Facade over {@link ciphersStore} that keeps it in sync with the API.
 * Exposes both observables and signals for templates.
 */
@Injectable({ providedIn: 'root' })
export class CiphersRepository {
  private readonly api = inject(CipherApiService);

  readonly ciphers$ = ciphersStore.pipe(selectAllEntities());
  readonly active$ = ciphersStore.pipe(selectActiveEntity());
  readonly activeId$ = ciphersStore.pipe(selectActiveId());
  readonly status$ = ciphersStore.pipe(selectRequestStatus('ciphers'));

  readonly ciphers = toSignal(this.ciphers$, { initialValue: [] as PersistedCipher[] });
  readonly active = toSignal(this.active$);
  readonly activeId = toSignal(this.activeId$);
  readonly status = toSignal(this.status$, { requireSync: true });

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
      tap((created) => ciphersStore.update(addEntities(created))),
    );
  }

  update(setting: PersistedCipher): Observable<PersistedCipher> {
    return this.api.updateSetting(setting).pipe(
      tap((updated) => ciphersStore.update(upsertEntities(updated))),
    );
  }

  remove(id: string): Observable<void> {
    return this.api.deleteSetting(id).pipe(
      tap(() => ciphersStore.update(deleteEntities(id))),
    );
  }

  /** Selects the setting used for encoding; `null` means the server preset. */
  setActive(id: string | null | undefined): void {
    ciphersStore.update(setActiveId(id ?? null));
  }
}
