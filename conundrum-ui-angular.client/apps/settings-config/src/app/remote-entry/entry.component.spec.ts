import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CiphersRepository, PersistedCipher, ciphersStore } from '@conundrum/shared-domain';
import { RemoteEntryComponent } from './entry.component';

describe('Settings Config RemoteEntryComponent', () => {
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

  const oneRotor: PersistedCipher = {
    id: 'preset-copy',
    date: '2026-12-01',
    type: 'Enigma',
    name: 'One rotor preset',
    summary: 'Rotor I, reflector B, plug A-K',
    bypassCharacters: ' -',
    rotors: [{ name: 'I', startingPosition: 'A', ringSetting: 0, map: 'EKMFLGDQVZNTOWYHXUSPAIBRCJ', notches: 'F' }],
    reflector: { name: 'Reflector', map: 'YRUHQSLDPXNGOKMIEBFZCWVJAT' },
    plugboard: ['AK'],
  };

  function create(saved: PersistedCipher[] = []) {
    const fixture = TestBed.createComponent(RemoteEntryComponent);
    http.expectOne('/api/ciphersettings').flush(saved);
    fixture.detectChanges();
    return fixture;
  }

  function button(fixture: ReturnType<typeof create>, text: string): HTMLButtonElement {
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>);
    const found = buttons.find((b) => b.textContent?.trim() === text);
    if (!found) {
      throw new Error(`No "${text}" button`);
    }
    return found;
  }

  it('saves a new setting and adds it to the shared store', () => {
    const fixture = create();
    fixture.componentInstance.name = 'Daily key';
    fixture.componentInstance.plugboard = 'AB';

    fixture.componentInstance.saveSetting();
    const req = http.expectOne('/api/ciphersettings');
    expect(req.request.method).toBe('POST');
    expect(req.request.body.name).toBe('Daily key');
    expect(req.request.body.plugboard).toEqual(['AB']);
    req.flush({ ...req.request.body, id: 'new-id' });
    fixture.detectChanges();

    expect(TestBed.inject(CiphersRepository).ciphers().map((c) => c.id)).toEqual(['new-id']);
    expect(fixture.nativeElement.querySelector('.ok')?.textContent).toContain('Daily key');
    expect(fixture.componentInstance.name).toBe('');
  });

  it('shows server validation errors when saving fails', () => {
    const fixture = create();
    fixture.componentInstance.name = 'Bad';
    fixture.componentInstance.plugboard = 'AA';

    fixture.componentInstance.saveSetting();
    http.expectOne('/api/ciphersettings').flush(
      { errors: { setting: ["Plugboard pair 'AA' must be two different letters A-Z."] } },
      { status: 400, statusText: 'Bad Request' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error')?.textContent).toContain("Plugboard pair 'AA'");
  });

  it('edits a saved setting in place, keeping its rotors and reflector', () => {
    const fixture = create([oneRotor]);

    button(fixture, 'Edit').click();
    fixture.detectChanges();
    const component = fixture.componentInstance;
    expect(fixture.nativeElement.querySelector('legend')?.textContent).toContain('Edit “One rotor preset”');
    expect([component.name, component.startingPositions, component.plugboard]).toEqual(['One rotor preset', 'A', 'AK']);

    component.name = 'My rotor';
    component.startingPositions = 'q';
    button(fixture, 'Save changes').click();
    const req = http.expectOne('/api/ciphersettings/preset-copy');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.name).toBe('My rotor');
    expect(req.request.body.rotors).toEqual([{ ...oneRotor.rotors[0], startingPosition: 'Q' }]);
    expect(req.request.body.reflector).toEqual(oneRotor.reflector);
    req.flush(req.request.body);
    fixture.detectChanges();

    expect(TestBed.inject(CiphersRepository).ciphers().map((c) => c.name)).toEqual(['My rotor']);
    expect(component.editing()).toBeNull();
    expect(fixture.nativeElement.querySelector('.ok')?.textContent).toContain('My rotor');
    expect(button(fixture, 'Save setting')).toBeTruthy();
  });

  it('cancels an edit without saving', () => {
    const fixture = create([oneRotor]);
    button(fixture, 'Edit').click();
    fixture.detectChanges();

    button(fixture, 'Cancel').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.editing()).toBeNull();
    expect(fixture.componentInstance.name).toBe('');
    expect(fixture.nativeElement.querySelector('legend')?.textContent).toContain('New Enigma I setting');
  });

  it('leaves edit mode when the setting being edited is deleted', () => {
    const fixture = create([oneRotor]);
    button(fixture, 'Edit').click();

    fixture.componentInstance.remove('preset-copy');
    http.expectOne('/api/ciphersettings/preset-copy').flush(null, { status: 204, statusText: 'No Content' });

    expect(fixture.componentInstance.editing()).toBeNull();
  });

  it('explains the per-user limit when the server refuses a new setting', () => {
    const fixture = create();
    fixture.componentInstance.name = 'One too many';

    fixture.componentInstance.saveSetting();
    http.expectOne('/api/ciphersettings').flush(
      { title: 'Setting limit reached', detail: 'You can store at most 50 cipher settings. Delete one to add another.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.error')?.textContent).toContain('at most 50 cipher settings');
  });
});
