import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CipherTypeDescriptor, provideCipherKit } from '@conundrum/cipher-kit';
import { CipherSettingBase, CiphersRepository, PersistedCipher, ciphersStore } from '@conundrum/shared-domain';
import { RemoteEntryComponent } from './entry.component';

/** A made-up cipher: the page must work with any plug-in. */
interface PlugSetting extends CipherSettingBase {
  key: string;
}

@Component({
  selector: 'app-fake-configurator',
  template: `<button (click)="turn()">Turn {{ setting().key }}</button>`,
})
class FakeConfiguratorComponent {
  readonly setting = input.required<PlugSetting>();
  readonly catalog = input.required<unknown>();
  readonly settingChange = output<PlugSetting>();

  turn(): void {
    this.settingChange.emit({ ...this.setting(), key: 'turned', name: 'not yours' });
  }
}

const fakePlugin = (type: string) => ({
  type,
  configurator: FakeConfiguratorComponent,
  summarize: (setting: PlugSetting) => `key ${setting.key}`,
  newSetting: (catalog: { key: string }) => ({ type, name: '', date: '2026-12-18', key: catalog.key }),
});

const types: CipherTypeDescriptor[] = [
  { type: 'One', displayName: 'Cipher One', remote: 'cipherOne', reciprocal: true },
  { type: 'Two', displayName: 'Cipher Two', remote: 'cipherTwo', reciprocal: false },
  { type: 'Broken', displayName: 'Broken one', remote: 'cipherBroken', reciprocal: true },
];

const saved: PersistedCipher & PlugSetting = {
  id: 'saved-id',
  date: '2026-12-01',
  type: 'One',
  name: 'Daily key',
  summary: 'For Mondays',
  revision: 3,
  key: 'monday',
};

describe('Settings Config RemoteEntryComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    ciphersStore.reset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      imports: [RemoteEntryComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideCipherKit({
          loadRemoteModule: async (remote) => {
            if (remote === 'cipherBroken') {
              throw new Error('remote is down');
            }
            return { plugin: fakePlugin(remote === 'cipherOne' ? 'One' : 'Two') };
          },
        }),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  /** Opens the page and waits until the form shows a new setting of the first type. */
  async function open(settings: PersistedCipher[] = []) {
    const fixture = TestBed.createComponent(RemoteEntryComponent);
    const element: HTMLElement = fixture.nativeElement;
    http.expectOne('/api/ciphersettings').flush(settings);
    fixture.autoDetectChanges();
    http.expectOne('/api/v2/ciphers').flush(types);
    await vi.waitFor(() => http.expectOne('/api/v2/ciphers/One/catalog').flush({ key: 'one' }));
    await vi.waitFor(() => expect(element.textContent).toContain('Turn one'));
    await fixture.whenStable();

    const field = (label: string) => {
      const found = [...element.querySelectorAll('label')].find((l) => l.textContent?.trim().startsWith(label));
      return found?.querySelector('input, select') as HTMLInputElement | HTMLSelectElement;
    };
    const type = async (label: string, text: string) => {
      field(label).value = text;
      field(label).dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    const buttons = (text: string) => [...element.querySelectorAll('button')].filter((b) => b.textContent?.trim() === text);
    const click = async (text: string) => {
      const [button] = buttons(text);
      if (!button) {
        throw new Error(`No "${text}" button`);
      }
      button.click();
      await fixture.whenStable();
    };
    const choose = async (displayName: string) => {
      const select = field('Cipher type') as HTMLSelectElement;
      select.selectedIndex = [...select.options].findIndex((o) => o.text === displayName);
      select.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };
    return { fixture, element, field, type, buttons, click, choose, legend: () => element.querySelector('legend')?.textContent?.trim() };
  }

  it('saves a new setting as the plug-in made it, under the name typed on the page', async () => {
    const page = await open();
    expect(page.legend()).toBe('New Cipher One setting');
    expect(page.buttons('Save setting')[0].disabled).toBe(true);

    await page.type('Name', ' Daily key ');
    await page.click('Turn one');
    await page.click('Save setting');

    const request = http.expectOne('/api/ciphersettings');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ type: 'One', name: 'Daily key', date: '2026-12-18', key: 'turned' });
    request.flush({ ...request.request.body, id: 'new-id' });
    await page.fixture.whenStable();

    expect(TestBed.inject(CiphersRepository).ciphers().map((c) => c.id)).toEqual(['new-id']);
    expect(page.element.querySelector('.ok')?.textContent).toBe('Saved “Daily key”.');
    expect(page.field('Name').value).toBe('');
    expect(page.buttons('Turn turned')).toHaveLength(1); // the key stays, ready for the next setting
  });

  it('starts a setting of another type', async () => {
    const page = await open();

    await page.choose('Cipher Two');
    await vi.waitFor(() => http.expectOne('/api/v2/ciphers/Two/catalog').flush({ key: 'two' }));

    await vi.waitFor(() => expect(page.element.textContent).toContain('Turn two'));
    expect(page.legend()).toBe('New Cipher Two setting');
  });

  it('says so when a type has no working plug-in, and the rest keeps working', async () => {
    const page = await open([saved, { ...saved, id: 'broken-id', type: 'Broken', name: 'Old thing' }]);
    await vi.waitFor(async () => {
      await page.fixture.whenStable();
      const rows = [...page.element.querySelectorAll('li')].map((li) => li.querySelector('.key-sheet')?.textContent);
      expect(rows).toEqual(['key monday', 'Not supported in this version']);
    });

    expect(page.buttons('Edit').map((b) => b.disabled)).toEqual([false, true]);
    expect(page.buttons('Delete').map((b) => b.disabled)).toEqual([false, false]);

    await page.choose('Broken one');
    expect(page.element.querySelector('.error')?.textContent).toBe("Broken one isn't supported in this version.");
    expect(page.buttons('Save setting')[0].disabled).toBe(true);
  });

  it('edits a saved setting in place, sending back its revision', async () => {
    const page = await open([saved]);

    await page.click('Edit');
    expect(page.legend()).toBe('Edit “Daily key”');
    expect(page.field('Name').value).toBe('Daily key');
    expect(page.field('Cipher type')).toBeUndefined(); // the type of a saved setting is fixed

    await page.type('Summary', '');
    await page.click('Turn monday');
    await page.click('Save changes');

    const request = http.expectOne('/api/ciphersettings/saved-id');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ ...saved, summary: undefined, key: 'turned' });
    request.flush({ ...request.request.body, revision: 4 });
    await page.fixture.whenStable();

    expect(page.element.querySelector('.ok')?.textContent).toContain('Daily key');
    expect(page.legend()).toBe('New Cipher One setting');
    expect(TestBed.inject(CiphersRepository).ciphers()).toMatchObject([{ key: 'turned', revision: 4 }]);
  });

  it('cancels an edit without saving', async () => {
    const page = await open([saved]);
    await page.click('Edit');

    await page.click('Cancel');

    expect(page.legend()).toBe('New Cipher One setting');
    await vi.waitFor(() => expect(page.field('Name').value).toBe(''));
  });

  it('leaves edit mode when the setting being edited is deleted', async () => {
    const page = await open([saved]);
    await page.click('Edit');

    await page.click('Delete');
    http.expectOne('/api/ciphersettings/saved-id').flush(null, { status: 204, statusText: 'No Content' });
    await page.fixture.whenStable();

    expect(page.legend()).toBe('New Cipher One setting');
    expect(page.element.textContent).toContain('No saved settings yet.');
  });

  it.each([
    [400, { errors: { setting: ['The key is wrong.'] } }, 'The key is wrong.'],
    [409, { title: 'Setting limit reached', detail: 'You can store at most 50 cipher settings.' }, 'at most 50 cipher settings'],
  ])('shows what the server says when it refuses a setting with %i', async (status, body, message) => {
    const page = await open();
    await page.type('Name', 'Refused');
    await page.click('Save setting');

    http.expectOne('/api/ciphersettings').flush(body, { status, statusText: 'Refused' });
    await page.fixture.whenStable();

    expect(page.element.querySelector('.error')?.textContent).toContain(message);
    expect(page.field('Name').value).toBe('Refused');
  });

  it('keeps an edit that was started while the new setting was still loading', async () => {
    const fixture = TestBed.createComponent(RemoteEntryComponent);
    http.expectOne('/api/ciphersettings').flush([saved]);
    http.expectOne('/api/v2/ciphers').flush(types);
    const catalog = await vi.waitFor(() => http.expectOne('/api/v2/ciphers/One/catalog'));

    fixture.componentInstance.edit(saved);
    catalog.flush({ key: 'one' });
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done));

    expect(fixture.componentInstance.draft()).toEqual(saved);
  });
});
