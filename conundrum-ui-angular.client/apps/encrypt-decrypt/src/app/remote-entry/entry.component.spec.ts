import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CipherMachineMessage, provideCipherKit } from '@conundrum/cipher-kit';
import {
  CipherSettingBase,
  CiphersRepository,
  MessagesRepository,
  PersistedCipher,
  WorkspaceService,
  ciphersStore,
  workspaceStore,
} from '@conundrum/shared-domain';
import { RemoteEntryComponent } from './entry.component';

/** A made-up machine, which counts its keys: the page must work with any plug-in. */
@Component({
  selector: 'app-fake-machine',
  template: `
    <output>{{ message().state }}{{ locked() ? ' locked' : '' }}{{ typing() ? '' : ' quiet' }}</output>
    <button (click)="press.emit('K')">Key K</button>
    <button (click)="setStart.emit(50)">Start at 50</button>
  `,
})
class FakeMachineComponent {
  readonly message = input.required<CipherMachineMessage<CipherSettingBase, number>>();
  readonly catalog = input.required<unknown>();
  readonly locked = input.required<boolean>();
  readonly typing = input.required<boolean>();
  readonly press = output<string>();
  readonly setStart = output<number>();
}

const plugin = {
  type: 'One',
  machine: FakeMachineComponent,
  summarize: ({ name }: CipherSettingBase) => `key of ${name}`,
  startState: () => 0,
  keysRequest: (key: CipherSettingBase, at: number, letters: string) => ({ revision: key.revision, at, input: letters }),
  readKeys: ({ outputs }: { outputs: string }, from: number) =>
    [...outputs].map((letter, i) => ({ input: letter.toUpperCase(), output: letter, state: from + i + 1 })),
};

const shark: PersistedCipher = { id: 's1', type: 'One', name: 'Shark', date: '2026-12-19', revision: 1 };
const triton: PersistedCipher = { ...shark, id: 's2', name: 'Triton' };
const broken: PersistedCipher = { ...shark, id: 's3', name: 'Old thing', type: 'Broken' };

describe('Messages page', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    ciphersStore.reset();
    workspaceStore.reset();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        provideCipherKit({
          loadRemoteModule: async (remote) => {
            if (remote !== 'cipherOne') {
              throw new Error('remote is down');
            }
            return { plugin };
          },
        }),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  async function open(settings = [shark, triton]) {
    await TestBed.inject(WorkspaceService).open('ada');
    const fixture = TestBed.createComponent(RemoteEntryComponent);
    const element: HTMLElement = fixture.nativeElement;
    fixture.autoDetectChanges();
    http.expectOne('/api/ciphersettings').flush(settings);
    await fixture.whenStable();
    http.match('/api/v2/ciphers').forEach((r) =>
      r.flush([
        { type: 'One', displayName: 'Cipher One', description: 'The cipher One cipher.', remote: 'cipherOne', reciprocal: true },
        { type: 'Broken', displayName: 'Broken one', description: 'The broken one cipher.', remote: 'cipherBroken', reciprocal: true },
      ]),
    );
    await settle();

    async function settle() {
      await new Promise((done) => setTimeout(done));
      http.match('/api/v2/ciphers/One/catalog').forEach((r) => r.flush({}));
      await new Promise((done) => setTimeout(done));
      TestBed.tick(); // not whenStable(): that waits until a closed message can no longer be brought back
    }
    const button = (text: string) => {
      const found = [...element.querySelectorAll('button')].find(
        (b) => b.textContent?.trim().startsWith(text) || b.getAttribute('aria-label') === text,
      );
      if (!found) {
        throw new Error(`No "${text}" button`);
      }
      return found;
    };
    const click = async (text: string) => {
      button(text).click();
      await settle();
    };
    const start = async (setting: PersistedCipher) => {
      await click('+ New message');
      await click(`Cipher One ${setting.name}`);
    };
    /** Answers a request for keys with its letters in lower case. */
    const answer = async (request: TestRequest = http.expectOne('/api/v2/ciphers/One/keys')) => {
      request.flush({ outputs: request.request.body.input.toLowerCase() });
      await settle();
    };
    const key = async (name: string, target: EventTarget = document.body) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
      await settle();
    };
    const text = (selector: string) => element.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
    const tabs = () => [...element.querySelectorAll('[role="tab"] span')].map((tab) => tab.textContent);
    return { fixture, element, settle, button, click, start, answer, key, text, tabs, machine: () => text('output') };
  }
  const messages = () => TestBed.inject(MessagesRepository);

  it('starts a message from a saved setting, the last one used first', async () => {
    const page = await open([shark, triton, broken]);
    expect(page.text('.empty')).toContain('No messages are open');

    await page.start(triton);
    expect(page.tabs()).toEqual(['Triton']);
    expect(page.machine()).toBe('0');

    await page.click('+ New message');
    const choices = [...page.element.querySelectorAll<HTMLButtonElement>('app-new-message li button')];
    expect(choices.map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Cipher One Triton last usedkey of Triton',
      'Cipher One Shark key of Shark',
      'Broken one Old thing Not supported in this version',
    ]);
    expect(choices.map((b) => b.disabled)).toEqual([false, false, true]);
  });

  it('starts one message when the setting is clicked twice', async () => {
    const page = await open();
    await page.click('+ New message');
    const choice = page.button('Cipher One Shark');

    choice.click();
    choice.click();
    TestBed.tick();
    expect(choice.disabled).toBe(true);
    await page.settle();

    expect(page.tabs()).toEqual(['Shark']);
  });

  it('says so when the messages cannot be read, and tries again', async () => {
    localStorage.setItem('conundrum.ws.other', '{}');
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const page = await open();
    expect(page.text('[role="alert"]')).toContain("couldn't be read from this browser's storage");
    expect(page.element.textContent).not.toContain('Loading your messages');

    blocked.mockRestore();
    await page.click('Try again');

    expect(page.text('.empty')).toContain('No messages are open');
  });

  it('types on the machine, and shows letters that wait for an answer', async () => {
    const page = await open();
    await page.start(shark);

    await page.click('Key K');
    expect(page.text('.pending')).toBe('K');
    expect(page.machine()).toBe('0 locked');

    await page.answer();
    expect(page.text('.pending')).toBe('');
    expect(page.text('.in')).toBe('K');
    expect(page.text('.out')).toBe('k');
    expect(page.machine()).toBe('1 locked');
  });

  it('sends one request at a time per message, with all that was typed meanwhile', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    await page.click('Key K');
    await page.click('Key K');
    const first = http.expectOne('/api/v2/ciphers/One/keys');
    expect(first.request.body).toEqual({ revision: 1, at: 0, input: 'K' });

    await page.answer(first);

    const second = http.expectOne('/api/v2/ciphers/One/keys');
    expect(second.request.body).toEqual({ revision: 1, at: 1, input: 'KK' });
    await page.answer(second);
    expect(page.machine()).toBe('3 locked');
  });

  it('keeps messages apart while both are typed on', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    const first = http.expectOne('/api/v2/ciphers/One/keys');
    await page.start(triton);
    await page.click('Key K');
    await page.click('Key K');
    const [second] = http.match((r) => r.url.endsWith('/keys') && r.body !== first.request.body);

    await page.answer(second);
    await page.answer();
    await page.answer(first); // a tab that isn't showing gets its answer as well
    expect(page.machine()).toBe('2 locked');

    await page.click('Shark');
    expect(page.machine()).toBe('1 locked');
  });

  it('cancels a letter that is undone before its answer', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    const request = http.expectOne('/api/v2/ciphers/One/keys');

    await page.key('Backspace');

    expect(request.cancelled).toBe(true);
    expect(page.machine()).toBe('0');
    expect(page.button('Undo').disabled).toBe(true);
  });

  it('undoes with Backspace, but not while typing in a field', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    await page.answer();

    await page.key('Backspace', page.element.querySelector('input') as HTMLInputElement);
    expect(page.machine()).toBe('1 locked');
    await page.key('Backspace');
    expect(page.machine()).toBe('0');
  });

  it('locks the start with the first letter, and unlocks it with Clear', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Start at 50');
    expect(page.machine()).toBe('50');

    await page.click('Key K');
    await page.answer();
    await page.click('Reset to start');
    expect(page.machine()).toBe('50 locked');
    expect(page.text('.mark')).toBe('Back to the start');

    await page.click('Clear');
    expect(page.machine()).toBe('50');
    expect(page.element.querySelector('.mark')).toBeNull();
  });

  it('keeps letters the server did not answer, and tries again', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    http.expectOne('/api/v2/ciphers/One/keys').flush('', { status: 503, statusText: 'Unavailable' });
    await page.settle();
    expect(page.text('.banner')).toContain("The server didn't answer. The grey letters");
    http.expectNone('/api/v2/ciphers/One/keys');

    await page.click('Try again');
    await page.answer();

    expect(page.element.querySelector('.banner')).toBeNull();
    expect(page.text('.in')).toBe('K');
  });

  it('keeps letters whose answer has no steps, and tries again', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    http.expectOne('/api/v2/ciphers/One/keys').flush({ outputs: '' });
    await page.settle();
    expect(page.text('.banner')).toContain("The server's answer doesn't match the keys that were sent. The grey letters");
    expect(page.text('.pending')).toBe('K');

    await page.click('Try again');
    await page.answer();

    expect(page.text('.in')).toBe('K');
  });

  it('says why the letters of a cipher that is not supported stay unanswered', async () => {
    const page = await open([shark, broken]);
    const id = messages().open(broken, 0);
    messages().type(id, 'A');
    await page.settle();

    expect(page.text('.banner')).toContain("Broken one isn't supported in this version.");
  });

  it('sends letters that were still waiting when the page was left', async () => {
    const page = await open();
    await page.start(shark);
    page.fixture.destroy();
    messages().type(messages().active()?.id ?? '', 'HI');
    await page.settle();
    await page.answer();

    expect(messages().active()).toMatchObject({ state: 2, pending: '', tape: { output: 'hi' } });
  });

  it('runs a pasted text from the start, and leaves the tape alone', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    await page.answer();

    await page.click('Paste message');
    expect(page.machine()).toBe('1 locked quiet');
    const field = page.element.querySelector('textarea') as HTMLTextAreaElement;
    field.value = ' edpud nrgys\nzrcxn ';
    field.dispatchEvent(new Event('input'));
    await page.settle();
    await page.click('Encode');
    const request = http.expectOne('/api/v2/ciphers/One/keys');
    expect(request.request.body).toEqual({ revision: 1, at: 0, input: 'EDPUDNRGYSZRCXN' });
    request.flush({ outputs: 'AUFKLXABTEILUNG' });
    await page.settle();

    expect(page.text('.result pre')).toBe('AUFKL XABTE ILUNG');
    expect(page.machine()).toBe('1 locked quiet');
    expect(page.text('.in')).toBe('K');
  });

  it('keeps the spaces of a pasted text for a setting that lets them through, and says what the server refuses', async () => {
    const page = await open([{ ...shark, bypassCharacters: ' -' }]);
    await page.start(shark);
    await page.click('Paste message');
    const field = page.element.querySelector('textarea') as HTMLTextAreaElement;
    field.value = 'one\ntwo  3';
    field.dispatchEvent(new Event('input'));
    await page.settle();
    await page.click('Encode');

    const request = http.expectOne('/api/v2/ciphers/One/keys');
    expect(request.request.body.input).toBe('ONE TWO 3');
    request.flush({ errors: { input: ["Character '3' is not a letter."] } }, { status: 400, statusText: 'Bad Request' });
    await page.settle();

    expect(page.text('.error')).toBe("Character '3' is not a letter.");
  });

  it('offers to re-key when the setting is edited', async () => {
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    await page.answer();

    TestBed.inject(CiphersRepository).refresh('s1').subscribe();
    http.expectOne('/api/ciphersettings/s1').flush({ ...shark, revision: 2 });
    await page.settle();
    expect(page.text('.banner')).toContain('“Shark” was edited');

    const rekey = page.button('Re-key this message');
    rekey.click();
    rekey.click(); // marks the tape once all the same
    TestBed.tick();
    expect(rekey.disabled).toBe(true);
    await page.settle();
    expect(page.element.querySelector('.banner')).toBeNull();
    expect([...page.element.querySelectorAll('.mark')].map((mark) => mark.textContent)).toEqual(['Re-keyed to revision 2']);

    await page.click('Key K');
    const request = http.expectOne('/api/v2/ciphers/One/keys');
    expect(request.request.body).toMatchObject({ revision: 2, at: 0 });
    await page.answer(request);
  });

  it('brings a closed message back', async () => {
    const page = await open();
    await page.start(shark);
    await page.start(triton);

    await page.click('Close Shark');
    expect(page.tabs()).toEqual(['Triton']);
    expect(page.text('.toast')).toContain('Closed “Shark”.');

    page.element.querySelector<HTMLButtonElement>('.toast button')?.click();
    await page.settle();
    expect(page.tabs()).toEqual(['Shark', 'Triton']);
    expect(page.element.querySelector('.toast')).toBeNull();
  });

  it('copies the output in groups', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }));
    const page = await open();
    await page.start(shark);
    messages().type(messages().active()?.id ?? '', 'ABCDEFG');
    await page.settle();
    const request = http.expectOne('/api/v2/ciphers/One/keys');
    request.flush({ outputs: 'TUVWXYZ' });
    await page.settle();

    await page.click('Copy output');

    expect(writeText).toHaveBeenCalledWith('TUVWX YZ');
    expect(page.button('Copied')).toBeTruthy();
  });

  it('says so when the browser refuses the copy', async () => {
    const writeText = vi.fn(async () => {
      throw new DOMException('Denied', 'NotAllowedError');
    });
    vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }));
    const page = await open();
    await page.start(shark);
    await page.click('Key K');
    await page.answer();

    await page.click('Copy output');

    expect(page.text('app-tape [role="alert"]')).toContain("The browser didn't allow the copy.");
    expect(page.button('Copy output')).toBeTruthy();
  });

  it('moves a message to a window of its own, and lists it if no window took it', async () => {
    const openWindow = vi.fn(); // as when the browser blocks the window: nothing opens the new workspace
    vi.stubGlobal('open', openWindow);
    const page = await open();
    await page.start(shark);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

    page.button('Pop out').click();
    TestBed.tick();

    expect(page.tabs()).toEqual([]);
    expect(openWindow.mock.lastCall?.[0]).toMatch(/\?ws=[\w-]+$/);
    expect(page.text('.toast')).toContain('Moved “Shark” to a new window.');
    // A window that did open needs time to claim the workspace. Until then, coming back here doesn't list it either.
    window.dispatchEvent(new Event('focus'));
    await vi.advanceTimersByTimeAsync(1000);
    TestBed.tick();
    expect(page.text('summary')).toBeUndefined();

    await vi.advanceTimersByTimeAsync(7000);
    vi.useRealTimers();
    await page.settle();

    expect(page.element.querySelector('.toast')).toBeNull();
    expect(page.text('summary')).toBe('Restore messages…');
    expect(page.text('app-restore-messages li span')).toContain('Shark');
  });

  it('keeps the way back to a closed message when another one is popped out', async () => {
    vi.stubGlobal('open', vi.fn());
    const page = await open();
    await page.start(shark);
    await page.start(triton);
    await page.click('Close Shark');

    await page.click('Pop out');
    expect([...page.element.querySelectorAll('.toast')].map((toast) => toast.textContent?.trim().slice(0, 14))).toEqual([
      'Closed “Shark”',
      'Moved “Triton”',
    ]);

    await page.click('Undo');
    expect(page.tabs()).toEqual(['Shark']);
  });

  it('looks for closed workspaces again when the window gets the focus back', async () => {
    const page = await open();
    expect(page.text('summary')).toBeUndefined();
    const closed = { version: 1, owner: 'ada', updatedAt: Date.now(), lastSettingId: null, activeId: null, messages: [{ title: 'Dolphin' }] };
    localStorage.setItem('conundrum.ws.closed', JSON.stringify(closed));

    window.dispatchEvent(new Event('focus'));
    await page.settle();

    expect(page.text('app-restore-messages li span')).toContain('Dolphin');
  });
});
