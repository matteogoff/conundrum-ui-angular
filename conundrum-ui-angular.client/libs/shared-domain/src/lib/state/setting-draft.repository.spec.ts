import { TestBed } from '@angular/core/testing';
import { SettingDraftRepository, settingDraftStore } from './setting-draft.repository';

describe('SettingDraftRepository', () => {
  const stored = () => JSON.parse(sessionStorage.getItem('conundrum.settingDraft') ?? 'null')?.draft;
  let drafts: SettingDraftRepository;

  beforeEach(() => {
    settingDraftStore.reset();
    drafts = TestBed.inject(SettingDraftRepository);
  });

  it('changes the draft it has, and starts none of its own', () => {
    drafts.patch({ name: 'Nothing to change' });
    expect(drafts.draft()).toBeNull();

    drafts.set({ type: 'Enigma', name: '', date: '2026-12-19' });
    drafts.patch({ name: 'Daily key' });

    expect(drafts.draft()).toEqual({ type: 'Enigma', name: 'Daily key', date: '2026-12-19' });
  });

  it('is kept for this browser tab only', () => {
    drafts.set({ type: 'Enigma', name: 'Daily key', date: '2026-12-19' });

    expect(stored()).toMatchObject({ name: 'Daily key' });
    expect(localStorage.getItem('conundrum.settingDraft')).toBeNull();

    drafts.set(null);
    expect(stored()).toBeNull();
  });
});
