import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PersistedCipher } from '../models/cipher-setting';
import { MessagesRepository } from './messages.repository';
import { WorkspaceService } from './workspace.service';
import { workspaceStore } from './workspace.store';

const setting: PersistedCipher = { id: 's1', type: 'One', name: 'Shark', date: '2026-12-19' };
const DAY = 24 * 60 * 60 * 1000;

/** The browser's locks, shared by every tab. A lock is held until `release`, as when its tab is closed. */
class FakeLocks {
  readonly held = new Set<string>();

  async request(name: string, options: LockOptions, callback: (lock: Lock | null) => unknown): Promise<unknown> {
    if (this.held.has(name)) {
      if (options.signal) {
        throw new DOMException('Timed out', 'TimeoutError');
      }
      return callback(null);
    }
    this.held.add(name);
    const result = callback({ name, mode: 'exclusive' });
    if (!(result instanceof Promise)) {
      this.held.delete(name); // a lock for one action only
    }
    return result;
  }

  async query(): Promise<LockManagerSnapshot> {
    return { held: [...this.held].map((name) => ({ name })) };
  }
}

describe('WorkspaceService', () => {
  let locks: FakeLocks;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    locks = new FakeLocks();
    vi.stubGlobal('navigator', Object.create(navigator, { locks: { value: locks } }));
    vi.stubGlobal('open', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    history.replaceState(null, '', '/');
  });

  /** Loads the app in a browser tab. What went before is another tab, or this one before a reload. */
  async function tab(owner = 'ada') {
    TestBed.resetTestingModule();
    workspaceStore.reset();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const workspace = TestBed.inject(WorkspaceService);
    await workspace.open(owner);
    const messages = TestBed.inject(MessagesRepository);
    return { workspace, messages, wsId: workspaceStore.getValue().wsId, titles: () => messages.messages().map((m) => m.title) };
  }
  const save = () => window.dispatchEvent(new Event('pagehide'));
  /** Leaves the tab open and moves to a new one. */
  const leaveOpen = () => {
    save();
    sessionStorage.clear();
  };
  const closeTab = (wsId: string) => {
    save();
    locks.held.delete(`conundrum.ws.${wsId}`);
    sessionStorage.clear();
  };
  const stored = () => Object.keys(localStorage).filter((key) => key.startsWith('conundrum.ws.'));

  it('is ready once it has opened', async () => {
    const workspace = TestBed.inject(WorkspaceService);
    expect(workspace.ready()).toBe(false);

    await workspace.open('ada');

    expect(workspace.ready()).toBe(true);
  });

  it('brings the messages back after a reload', async () => {
    const before = await tab();
    const id = before.messages.open(setting, { at: 1 });
    before.messages.open(setting, { at: 2 });
    before.messages.setActive(id);
    before.messages.type(id, 'HI');
    save();
    locks.held.clear();

    const after = await tab();

    expect(after.wsId).toBe(before.wsId);
    expect(after.messages.active()).toMatchObject({ id, startState: { at: 1 }, pending: 'HI' });
    expect(after.titles()).toEqual(['Shark', 'Shark #2']);
    expect(after.messages.lastSettingId()).toBe('s1');
  });

  it('saves a little after a change', async () => {
    const { messages, wsId } = await tab();
    messages.open(setting, 0);

    await vi.waitFor(() => expect(localStorage.getItem(`conundrum.ws.${wsId}`)).toContain('Shark'));
  });

  it('gives a duplicated tab a copy of its own', async () => {
    const first = await tab();
    first.messages.open(setting, 0);
    save(); // the first tab stays open, and the new one starts with its session storage

    const second = await tab();

    expect(second.wsId).not.toBe(first.wsId);
    expect(second.titles()).toEqual(['Shark']);
    second.messages.open(setting, 0);
    save();
    expect(stored()).toHaveLength(2);
    expect(JSON.parse(localStorage.getItem(`conundrum.ws.${first.wsId}`) ?? '').messages).toHaveLength(1);
  });

  it('starts empty beside an open tab, and takes over from a closed one', async () => {
    const first = await tab();
    first.messages.open(setting, 0);
    leaveOpen();

    const second = await tab();
    expect(second.titles()).toEqual([]);
    closeTab(second.wsId);
    closeTab(first.wsId);

    expect((await tab()).wsId).toBe(first.wsId);
  });

  it("never shows another account's messages", async () => {
    const ada = await tab('ada');
    ada.messages.open(setting, 0);
    save();
    locks.held.clear();

    const bob = await tab('bob');
    expect(bob.titles()).toEqual([]);
    expect(await bob.workspace.closed()).toEqual([]);
    locks.held.clear();

    expect((await tab('ada')).titles()).toEqual(['Shark']);
  });

  it('moves a message to a window of its own', async () => {
    const first = await tab();
    first.messages.open(setting, 0);
    const id = first.messages.open(setting, 0);

    const wsId = first.workspace.popOut(id) ?? '';
    first.workspace.openWindow(wsId);

    expect(first.titles()).toEqual(['Shark']);
    expect(window.open).toHaveBeenCalledWith(`/?ws=${wsId}`, '_blank', 'noopener');

    leaveOpen();
    history.replaceState(null, '', `/?ws=${wsId}`);
    const second = await tab();
    expect(second.wsId).toBe(wsId);
    expect(second.titles()).toEqual(['Shark #2']);
  });

  it('lists the workspaces of closed tabs, and brings their messages here', async () => {
    const old = await tab();
    old.messages.open(setting, 0);
    leaveOpen();
    const other = await tab();
    other.messages.open(setting, 0);
    leaveOpen();
    const now = await tab();
    now.messages.open(setting, 0);
    closeTab(old.wsId);

    const closed = await now.workspace.closed();
    expect(closed).toMatchObject([{ wsId: old.wsId, titles: ['Shark'] }]);
    await now.workspace.bringHere(old.wsId);

    expect(now.titles()).toEqual(['Shark', 'Shark #2']);
    expect(await now.workspace.closed()).toEqual([]);
    expect(localStorage.getItem(`conundrum.ws.${old.wsId}`)).toBeNull();

    await now.workspace.bringHere(other.wsId); // still open in its own tab
    expect(now.titles()).toHaveLength(2);
  });

  it('cleans up workspaces that are empty, old or unreadable, but not those of a later version', async () => {
    const saved = (change: object) => JSON.stringify({ version: 1, owner: 'bob', updatedAt: Date.now(), messages: [{}], ...change });
    localStorage.setItem('conundrum.ws.empty', saved({ messages: [] }));
    localStorage.setItem('conundrum.ws.old', saved({ updatedAt: Date.now() - 31 * DAY }));
    localStorage.setItem('conundrum.ws.broken', '{');
    localStorage.setItem('conundrum.ws.before', saved({ version: 0 }));
    localStorage.setItem('conundrum.ws.half', JSON.stringify({ version: 1, owner: 'ada', updatedAt: Date.now() }));
    localStorage.setItem('conundrum.ws.next', saved({ version: 99, owner: 'ada' })); // another tab may run that version
    localStorage.setItem('conundrum.ws.next-old', saved({ version: 99, updatedAt: Date.now() - 31 * DAY }));
    localStorage.setItem('conundrum.ws.fine', saved({}));

    const { wsId, workspace } = await tab();

    expect(stored().filter((key) => !key.endsWith(wsId)).sort()).toEqual(['conundrum.ws.fine', 'conundrum.ws.next']);
    expect(await workspace.closed()).toEqual([]); // and it isn't offered, because this version can't read it
  });

  it('removes the saved settings that an earlier version kept in this browser', async () => {
    localStorage.setItem('conundrum.ciphers', '{}');

    await tab();

    expect(localStorage.getItem('conundrum.ciphers')).toBeNull();
  });

  it('says so when the messages cannot be loaded, and tries again when asked', async () => {
    const first = await tab();
    first.messages.open(setting, 0);
    closeTab(first.wsId);
    const blocked = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const { workspace, titles } = await tab();
    expect(workspace.openFailed()).toBe(true);
    expect(workspace.ready()).toBe(false);
    expect(logged).toHaveBeenCalledOnce(); // the reason is kept for whoever looks into it

    logged.mockRestore();
    blocked.mockRestore();
    await workspace.retry();

    expect(workspace.openFailed()).toBe(false);
    expect(workspace.ready()).toBe(true);
    expect(titles()).toEqual(['Shark']);
  });

  it('says so when there is no room to save', async () => {
    const { workspace, messages, titles } = await tab();
    const id = messages.open(setting, 0);
    const full = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });

    expect(workspace.popOut(id)).toBeNull();
    expect(workspace.saveFailed()).toBe(true);
    expect(titles()).toEqual(['Shark']);

    full.mockRestore();
    save();
    expect(workspace.saveFailed()).toBe(false);
  });
});
