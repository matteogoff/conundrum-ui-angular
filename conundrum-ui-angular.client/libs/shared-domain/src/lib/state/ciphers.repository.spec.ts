import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CipherSettingBase, PersistedCipher } from '../models/cipher-setting';
import { CiphersRepository, ciphersStore } from './ciphers.repository';

function setting(id: string, name: string, type = 'Enigma'): PersistedCipher {
  return { id, name, date: '2026-09-27', type };
}

describe('CiphersRepository', () => {
  let repo: CiphersRepository;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    ciphersStore.reset();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    repo = TestBed.inject(CiphersRepository);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('load() stores the settings and reports success', () => {
    repo.load().subscribe();
    expect(repo.status().value).toBe('pending');

    http.expectOne('/api/ciphersettings').flush([setting('a', 'Alpha'), setting('b', 'Beta')]);

    expect(repo.ciphers().map((c) => c.name)).toEqual(['Alpha', 'Beta']);
    expect(repo.status().value).toBe('success');
  });

  it('keeps settings of any type, with the fields it does not know about', () => {
    const caesar = { ...setting('c', 'Gamma', 'Caesar'), startingPosition: 'Z' };

    repo.load().subscribe();
    http.expectOne('/api/ciphersettings').flush([setting('a', 'Alpha'), caesar]);

    expect(repo.ciphers()).toEqual([setting('a', 'Alpha'), caesar]);
  });

  it('load() is served from the store once cached, unless forced', () => {
    repo.load().subscribe();
    http.expectOne('/api/ciphersettings').flush([setting('a', 'Alpha')]);

    repo.load().subscribe();
    http.expectNone('/api/ciphersettings');

    repo.load(true).subscribe();
    http.expectOne('/api/ciphersettings').flush([]);
    expect(repo.ciphers()).toEqual([]);
  });

  it('refresh() replaces one setting with its latest version', () => {
    repo.load().subscribe();
    http.expectOne('/api/ciphersettings').flush([setting('a', 'Alpha'), setting('b', 'Beta')]);

    repo.refresh('b').subscribe();
    http.expectOne('/api/ciphersettings/b').flush({ ...setting('b', 'Better'), revision: 2 });

    expect(repo.ciphers().map((c) => c.name)).toEqual(['Alpha', 'Better']);
  });

  it('load() records an error status when the API fails', () => {
    repo.load().subscribe({ error: () => undefined });
    http.expectOne('/api/ciphersettings').flush('boom', { status: 500, statusText: 'Server Error' });

    expect(repo.status().value).toBe('error');
  });

  it('create() adds the stored setting returned by the API', () => {
    const draft: CipherSettingBase = { ...setting('ignored', 'New') };
    delete draft.id;

    repo.create(draft).subscribe();
    const req = http.expectOne('/api/ciphersettings');
    expect(req.request.method).toBe('POST');
    req.flush(setting('new-id', 'New'));

    expect(repo.ciphers().map((c) => c.id)).toEqual(['new-id']);
  });

  it('remove() deletes the setting from the store', () => {
    repo.load().subscribe();
    http.expectOne('/api/ciphersettings').flush([setting('a', 'Alpha'), setting('b', 'Beta')]);

    repo.remove('a').subscribe();
    const req = http.expectOne('/api/ciphersettings/a');
    expect(req.request.method).toBe('DELETE');
    req.flush(null);

    expect(repo.ciphers().map((c) => c.id)).toEqual(['b']);
  });

  it('setActive() selects a setting and persists only the selection', () => {
    repo.load().subscribe();
    http.expectOne('/api/ciphersettings').flush([setting('a', 'Alpha')]);

    repo.setActive('a');

    expect(repo.active()?.name).toBe('Alpha');
    expect(JSON.parse(localStorage.getItem('conundrum.ciphers') ?? '{}')).toEqual({ activeId: 'a' });
  });
});
