import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CiphersRepository, ciphersStore } from '@conundrum/shared-domain';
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

  function create() {
    const fixture = TestBed.createComponent(RemoteEntryComponent);
    http.expectOne('/api/ciphersettings').flush([]);
    fixture.detectChanges();
    return fixture;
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
});
