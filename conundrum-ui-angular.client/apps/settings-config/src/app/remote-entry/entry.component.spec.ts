import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { CipherTypeDescriptor, provideCipherKit } from '@conundrum/cipher-kit';
import {
  CipherSettingBase,
  CiphersRepository,
  MessagesRepository,
  PersistedCipher,
  SettingDraftRepository,
  WorkspaceService,
  ciphersStore,
  settingDraftStore,
  workspaceStore,
} from '@conundrum/shared-domain';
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
    this.settingChange.emit({ ...this.setting(), key: 'turned', name: 'not yours', bypassCharacters: 'not yours' });
  }
}

const fakePlugin = (type: string) => ({
  type,
  configurator: FakeConfiguratorComponent,
  summarize: (setting: PlugSetting) => `key ${setting.key}`,
  newSetting: (catalog: { key: string }) => ({ type, name: '', date: '2026-12-18', key: catalog.key }),
  startState: (setting: PlugSetting) => ({ at: setting.key }),
  keysRequest: (setting: PlugSetting, state: unknown, input: string, { direction }: { direction?: string } = {}) => ({ setting, state, input, direction }),
  readKeys: ({ outputs }: { outputs: string }) => [...outputs].map((letter) => ({ input: '?', output: letter, state: {} })),
});

const types: CipherTypeDescriptor[] = [
  { type: 'One', displayName: 'Cipher One', description: 'The cipher One cipher.', remote: 'cipherOne', reciprocal: true },
  { type: 'Two', displayName: 'Cipher Two', description: 'The cipher Two cipher.', remote: 'cipherTwo', reciprocal: false },
  { type: 'Broken', displayName: 'Broken one', description: 'The broken one cipher.', remote: 'cipherBroken', reciprocal: true },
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
    sessionStorage.clear();
    ciphersStore.reset();
    settingDraftStore.reset();
    workspaceStore.reset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      imports: [RemoteEntryComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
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
    const picker = () => element.querySelector<HTMLElement>('.cards');
    const cards = () => [...(picker()?.querySelectorAll('button') ?? [])];
    const card = (displayName: string) => {
      const found = cards().find((c) => c.querySelector('b')?.textContent === displayName);
      if (!found) {
        throw new Error(`No "${displayName}" card`);
      }
      return found;
    };
    const choose = async (displayName: string) => {
      card(displayName).click();
      await fixture.whenStable();
    };
    const bypass = () => TestBed.inject(SettingDraftRepository).draft()?.bypassCharacters;
    const legend = () => element.querySelector('legend')?.textContent?.trim();
    return { fixture, element, field, type, buttons, click, picker, cards, card, choose, bypass, legend };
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

  it('shows each type as a card with its description, and marks the chosen one', async () => {
    const page = await open();
    const read = () => page.cards().map((c) => [c.querySelector('b')?.textContent, c.querySelector('span')?.textContent, c.getAttribute('aria-pressed')]);

    expect(page.picker()?.getAttribute('role')).toBe('group');
    const name = page.element.querySelector(`#${page.picker()?.getAttribute('aria-labelledby')}`);
    expect(name?.textContent).toBe('Cipher type');
    expect(read()).toEqual([
      ['Cipher One', 'The cipher One cipher.', 'true'],
      ['Cipher Two', 'The cipher Two cipher.', 'false'],
      ['Broken one', 'The broken one cipher.', 'false'],
    ]);
    expect(page.cards().map((c) => c.disabled)).toEqual([false, false, false]);

    await page.choose('Cipher Two');
    await vi.waitFor(() => http.expectOne('/api/v2/ciphers/Two/catalog').flush({ key: 'two' }));
    await vi.waitFor(() => expect(page.element.textContent).toContain('Turn two'));

    expect(read().map(([, , pressed]) => pressed)).toEqual(['false', 'true', 'false']);
  });

  it('keeps what was typed when the chosen type is picked again', async () => {
    const page = await open();
    await page.type('Name', 'Half done');
    await page.click('Turn one');

    await page.choose('Cipher One');

    expect(page.field('Name').value).toBe('Half done');
    expect(page.buttons('Turn turned')).toHaveLength(1);
  });

  it('disables the cards while a setting is being saved', async () => {
    const page = await open();
    await page.type('Name', 'Daily key');

    await page.click('Save setting');
    expect(page.cards().map((c) => c.disabled)).toEqual([true, true, true]);

    const request = http.expectOne('/api/ciphersettings');
    request.flush({ ...request.request.body, id: 'new-id' });
    await page.fixture.whenStable();
    expect(page.cards().map((c) => c.disabled)).toEqual([false, false, false]);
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
    expect(page.cards().map((c) => c.disabled)).toEqual([false, false, true]);
  });

  it('says so when the type picked turns out to have no working plug-in', async () => {
    const page = await open();

    await page.choose('Broken one');

    await vi.waitFor(async () => {
      await page.fixture.whenStable();
      expect(page.element.querySelector('.error')?.textContent?.trim()).toBe("Broken one isn't supported in this version.");
    });
    expect(page.element.querySelector('.error')?.getAttribute('role')).toBe('alert');
    expect(page.buttons('Save setting')[0].disabled).toBe(true);
    expect(page.card('Broken one').disabled).toBe(true);
    expect(page.card('Cipher One').disabled).toBe(false);
  });

  describe('Bypass characters', () => {
    const label = 'Characters that pass through unchanged';

    it('shows a space as ␣, and says what the box is for', async () => {
      const page = await open([{ ...saved, bypassCharacters: ' -' }]);
      expect(page.field(label).value).toBe(''); // the made-up cipher starts with none

      await page.click('Edit');

      expect(page.field(label).value).toBe('␣-');
      const hint = page.element.querySelector(`#${page.field(label).getAttribute('aria-describedby')}`);
      expect(hint?.textContent).toContain('Such as a space or a full stop.');
    });

    it.each(['␣.', ' .'])('takes "%s" as a space and a full stop', async (typed) => {
      const page = await open();

      await page.type(label, typed);

      expect(page.bypass()).toBe(' .');
      expect(page.field(label).value).toBe('␣.');
    });

    it('drops a character that is there already, keeping the first', async () => {
      const page = await open();

      await page.type(label, '-␣- .-');

      expect(page.bypass()).toBe('- .');
      expect(page.field(label).value).toBe('-␣.');

      await page.type(label, '-␣..'); // the draft doesn't change, and the box still follows it
      expect(page.bypass()).toBe('- .');
      expect(page.field(label).value).toBe('-␣.');
    });

    it('takes them all away', async () => {
      const page = await open([{ ...saved, bypassCharacters: ' -' }]);
      await page.click('Edit');

      await page.type(label, '');

      expect(page.bypass()).toBe('');
    });

    it('saves them with the setting, whatever the plug-in sends back', async () => {
      const page = await open();
      await page.type('Name', 'Daily key');
      await page.type(label, '␣.');
      await page.click('Turn one');
      expect(page.field(label).value).toBe('␣.');

      await page.click('Save setting');

      const request = http.expectOne('/api/ciphersettings');
      expect(request.request.body).toEqual({ type: 'One', name: 'Daily key', date: '2026-12-18', key: 'turned', bypassCharacters: ' .' });
      request.flush({ ...request.request.body, id: 'new-id' });
      await page.fixture.whenStable();
      expect(page.field(label).value).toBe('␣.'); // they stay with the key, ready for the next setting
    });
  });

  it('edits a saved setting in place, sending back its revision', async () => {
    const page = await open([saved]);

    await page.click('Edit');
    expect(page.legend()).toBe('Edit “Daily key”');
    expect(page.field('Name').value).toBe('Daily key');
    expect(page.picker()).toBeNull(); // the type of a saved setting is fixed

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

  it('throws a new setting away', async () => {
    const page = await open();
    await page.type('Name', 'Never mind');
    await page.click('Turn one');

    await page.click('Cancel');

    await vi.waitFor(() => expect(page.field('Name').value).toBe(''));
    expect(page.buttons('Turn one')).toHaveLength(1);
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

  it('shows the draft again after a visit to another page', async () => {
    const page = await open([saved]);
    await page.type('Name', 'Half done');
    await page.click('Turn one');
    page.fixture.destroy();

    const fixture = TestBed.createComponent(RemoteEntryComponent);
    fixture.autoDetectChanges();
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;
    expect(element.querySelectorAll('input')[0].value).toBe('Half done');
    await vi.waitFor(() => expect(element.textContent).toContain('Turn turned'));
  });

  it('turns an edit into a new setting when the saved one is gone', async () => {
    TestBed.inject(SettingDraftRepository).set(saved);
    const fixture = TestBed.createComponent(RemoteEntryComponent);
    http.expectOne('/api/ciphersettings').flush([]);
    fixture.autoDetectChanges();
    http.expectOne('/api/v2/ciphers').flush(types);
    await vi.waitFor(() => http.expectOne('/api/v2/ciphers/One/catalog').flush({ key: 'one' }));
    await fixture.whenStable();

    expect(fixture.nativeElement.querySelector('.error').textContent).toContain('“Daily key” was deleted. Saving creates it again.');
    fixture.componentInstance.saveSetting();

    const request = http.expectOne({ method: 'POST', url: '/api/ciphersettings' });
    expect(request.request.body).toEqual({ ...saved, id: undefined, revision: undefined });
    request.flush(saved);
  });

  it('offers the latest version when someone else saved first', async () => {
    const page = await open([saved]);
    await page.click('Edit');
    await page.type('Name', 'Mine');
    await page.click('Save changes');
    http.expectOne('/api/ciphersettings/saved-id').flush({ detail: 'It was changed.' }, { status: 409, statusText: 'Conflict' });
    await page.fixture.whenStable();
    expect(page.element.querySelector('.error')?.textContent).toContain('It was changed.');
    expect(page.field('Name').value).toBe('Mine');

    await page.click('Load the latest');
    http.expectOne({ method: 'GET', url: '/api/ciphersettings/saved-id' }).flush({ ...saved, name: 'Theirs', revision: 4 });
    await page.fixture.whenStable();

    expect(page.field('Name').value).toBe('Theirs');
    expect(page.element.querySelector('.error')).toBeNull();
    expect(TestBed.inject(CiphersRepository).ciphers()).toMatchObject([{ name: 'Theirs', revision: 4 }]);
  });

  it('starts a message from a setting of any cipher', async () => {
    const page = await open([{ ...saved, id: 'two-id', type: 'Two' }, saved]);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await vi.waitFor(async () => {
      await page.fixture.whenStable();
      expect(page.buttons('Edit').map((b) => b.disabled)).toEqual([false, false]);
    });
    expect(page.buttons('New message').map((b) => b.disabled)).toEqual([true, true]); // no messages to add to yet

    await TestBed.inject(WorkspaceService).open('ada');
    await page.fixture.whenStable();
    await page.click('New message');
    await vi.waitFor(() => http.expectOne('/api/v2/ciphers/Two/catalog').flush({ key: 'two' }));

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/encrypt-decrypt'));
    const { active } = TestBed.inject(MessagesRepository);
    expect(active()).toMatchObject({ source: { settingId: 'two-id' }, startState: { at: 'monday' } });
  });

  it('says why no message can be started when the browser keeps none, and tries again', async () => {
    localStorage.setItem('conundrum.ws.other', '{}');
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const page = await open([saved]);
    await TestBed.inject(WorkspaceService).open('ada');
    await page.fixture.whenStable();
    expect(page.element.querySelector('[role="alert"]')?.textContent).toContain("Messages can't be started");
    expect(page.buttons('New message').map((b) => b.disabled)).toEqual([true]);

    blocked.mockRestore();
    await page.click('Try again');
    await vi.waitFor(async () => {
      await page.fixture.whenStable();
      expect(page.buttons('New message').map((b) => b.disabled)).toEqual([false]);
    });
    expect(page.element.querySelector('[role="alert"]')).toBeNull();
  });

  it('starts one message when New message is clicked twice', async () => {
    const page = await open([saved]);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await TestBed.inject(WorkspaceService).open('ada');
    await vi.waitFor(async () => {
      await page.fixture.whenStable();
      expect(page.buttons('New message').map((b) => b.disabled)).toEqual([false]);
    });
    const [button] = page.buttons('New message');

    button.click();
    button.click();
    TestBed.tick();
    expect(button.disabled).toBe(true);

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/encrypt-decrypt'));
    await page.fixture.whenStable();
    expect(TestBed.inject(MessagesRepository).messages()).toHaveLength(1);
    expect(page.buttons('New message').map((b) => b.disabled)).toEqual([false]);
  });

  describe('Test panel', () => {
    const nextKeys = (type: string) => vi.waitFor(() => http.expectOne(`/api/v2/ciphers/${type}/keys`));

    it('presses the letters on the unsaved setting, and again when it changes', async () => {
      const page = await open();
      expect(page.element.querySelector('[aria-label="Test direction"]')).toBeNull();

      await page.type('Type a few letters', 'hi');
      const first = await nextKeys('One');
      expect(first.request.body).toEqual({
        setting: { type: 'One', name: 'Test', date: '2026-12-18', key: 'one' },
        state: { at: 'one' },
        input: 'HI',
        direction: 'encrypt',
      });
      first.flush({ outputs: 'XY' });
      await vi.waitFor(() => expect(page.element.querySelector('output')?.textContent?.trim()).toBe('XY'));

      await page.click('Turn one');
      const second = await nextKeys('One');
      expect(second.request.body).toMatchObject({ setting: { key: 'turned' }, input: 'HI' });
      second.flush({ errors: { setting: ['The key is wrong.'] } }, { status: 400, statusText: 'Bad Request' });

      await vi.waitFor(() => expect(page.element.querySelector('output')?.textContent?.trim()).toBe('The key is wrong.'));
    });

    it('asks for the direction when encrypting and decrypting differ', async () => {
      const page = await open();
      await page.choose('Cipher Two');
      await vi.waitFor(() => http.expectOne('/api/v2/ciphers/Two/catalog').flush({ key: 'two' }));
      await vi.waitFor(() => expect(page.element.textContent).toContain('Turn two'));

      await page.click('Decrypt');
      await page.type('Type a few letters', 'A');

      const request = await nextKeys('Two');
      expect(request.request.body).toMatchObject({ input: 'A', direction: 'decrypt' });
      request.flush({ outputs: 'B' });
      await vi.waitFor(() => expect(page.element.querySelector('output')?.textContent?.trim()).toBe('B'));
    });
  });
});
