import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CiphersRepository, PersistedCipher, ciphersStore } from '@conundrum/shared-domain';
import { RemoteEntryComponent } from './entry.component';

const stored: PersistedCipher = {
  id: '665f1c2e9b1d4a3f2c8e7a10',
  name: 'Enigma I',
  date: '2026-09-27',
  type: 'Enigma',
  bypassCharacters: ' ',
  rotors: [{ name: 'I', startingPosition: 'A', ringSetting: 0, map: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notches: 'Q' }],
  reflector: { name: 'B', map: 'YRUHQSLDPXNGOKMIEBFZCWVJAT' },
  plugboard: [],
};

describe('Encrypt/Decrypt RemoteEntryComponent', () => {
  let http: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    ciphersStore.reset();
    await TestBed.configureTestingModule({
      imports: [RemoteEntryComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function create() {
    const fixture = TestBed.createComponent(RemoteEntryComponent);
    http.expectOne('/api/ciphersettings').flush([stored]);
    fixture.detectChanges();
    return fixture;
  }

  it('lists the stored settings after the preset option', () => {
    const fixture = create();
    const options = Array.from(fixture.nativeElement.querySelectorAll('option') as NodeListOf<HTMLOptionElement>);

    expect(options.map((o) => o.textContent?.trim())).toEqual(['— preset (server default) —', 'Enigma I (Enigma)']);
  });

  it('encodes with the selected setting id', () => {
    const fixture = create();
    TestBed.inject(CiphersRepository).setActive(stored.id);
    fixture.componentInstance.input = 'HELLO';

    fixture.componentInstance.encode();
    const req = http.expectOne('/api/encrypt');
    expect(req.request.body).toEqual({ input: 'HELLO', cipherSettingId: stored.id });
    req.flush({ input: 'HELLO', output: 'XYZZY', positions: { '0:I': 'F' } });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.result pre')?.textContent).toBe('XYZZY');
  });

  it('encodes with the server preset when nothing is selected', () => {
    const fixture = create();
    fixture.componentInstance.input = 'HI';

    fixture.componentInstance.encode();

    expect(http.expectOne('/api/encrypt').request.body).toEqual({ input: 'HI', cipherSettingId: undefined });
  });

  it('shows the server validation message when encoding fails', () => {
    const fixture = create();
    fixture.componentInstance.input = 'HI!';

    fixture.componentInstance.encode();
    http.expectOne('/api/encrypt').flush(
      { errors: { input: ["Character '!' is not an uppercase letter A-Z or a bypass character."] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error')?.textContent).toContain("Character '!'");
  });
});
