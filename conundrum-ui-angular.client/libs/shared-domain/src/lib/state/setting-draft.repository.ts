import { Injectable } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { createStore, select, setProp, withProps } from '@ngneat/elf';
import { persistState, sessionStorageStrategy } from '@ngneat/elf-persist-state';
import { CipherSettingBase } from '../models/cipher-setting';

/** The setting being made or edited on the Settings page. One with an id is an edit of that saved setting. */
export const settingDraftStore = createStore(
  { name: 'settingDraft' },
  withProps<{ draft: CipherSettingBase | null }>({ draft: null }),
);

// Session storage is per browser tab, and survives a reload: so each tab has a draft of its own.
persistState(settingDraftStore, { key: 'conundrum.settingDraft', storage: sessionStorageStrategy });

/** Keeps the Settings page's unsaved work while the user is on another page or reloads this one. */
@Injectable({ providedIn: 'root' })
export class SettingDraftRepository {
  readonly draft = toSignal(settingDraftStore.pipe(select((state) => state.draft)), { requireSync: true });

  set(draft: CipherSettingBase | null): void {
    settingDraftStore.update(setProp('draft', draft));
  }

  /** Changes some fields of the draft, if there is one. */
  patch(change: Partial<CipherSettingBase>): void {
    const draft = this.draft();
    if (draft) {
      this.set({ ...draft, ...change });
    }
  }
}
