import { Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { select, setProps } from '@ngneat/elf';
import { addEntities, getAllEntities, getEntity, setActiveId, setEntities } from '@ngneat/elf-entities';
import { debounceTime, fromEvent, merge } from 'rxjs';
import { Message } from '../models/message';
import { removeMessage, uniqueTitle } from './messages.repository';
import { workspaceStore } from './workspace.store';

const PREFIX = 'conundrum.ws.';
/** In session storage, which is per browser tab and survives a reload: the workspace this tab had. */
const TAB_KEY = 'conundrum.wsId';
/** Where saved settings were kept in local storage, before every visit loaded them from the server. Nothing reads it. */
const OLD_SETTINGS_KEY = 'conundrum.ciphers';
const VERSION = 1;
const KEEP_DAYS = 30;
/** How long a reloaded page waits for its former self to let go of the workspace, in milliseconds. */
const RELOAD_WAIT = 500;

/** A workspace as it is in local storage. */
interface SavedWorkspace {
  version: number;
  /** The account it belongs to, so that the next user of this browser doesn't get it. */
  owner: string;
  updatedAt: number;
  lastSettingId: string | null;
  activeId: string | null;
  messages: Message[];
}

/** A set of messages that isn't open in any browser tab. */
export interface ClosedWorkspace {
  readonly wsId: string;
  readonly titles: readonly string[];
  readonly updatedAt: number;
}

/**
 * Gives every browser tab a set of messages of its own, and keeps it in this browser's local storage. A tab holds a
 * lock on its workspace for as long as it lives, so no other tab can open the same one.
 */
@Injectable({ providedIn: 'root' })
export class WorkspaceService {
  /** Whether this tab's messages have been loaded. */
  readonly ready = toSignal(workspaceStore.pipe(select(({ wsId }) => wsId !== '')), { requireSync: true });
  /** Whether the last save failed, because the browser's storage is full or switched off. */
  readonly saveFailed = signal(false);
  /** Whether this tab's messages couldn't be loaded, because the browser's storage can't be read. {@link retry} tries again. */
  readonly openFailed = signal(false);

  private owner = '';
  private opened?: Promise<void>;
  /** The workspace that this window was opened for. Read before anything can change the address. */
  private readonly requested = new URLSearchParams(location.search).get('ws');

  constructor() {
    // Typing changes the store with every letter, so wait for a pause. Leaving the page can't wait.
    merge(workspaceStore.pipe(debounceTime(250)), fromEvent(window, 'pagehide'))
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.save());
  }

  /**
   * Opens this tab's workspace, for the account with this id: the one it had before a reload, the one it was opened
   * for, the last one that no other tab has open, or a new one. Only the first call does anything, because signing in
   * with another account loads the page again. It never rejects: a failure shows in {@link openFailed}.
   */
  open(owner: string): Promise<void> {
    return (this.opened ??= this.load(owner).then(
      () => this.openFailed.set(false),
      (error: unknown) => {
        console.error('The workspace could not be opened.', error);
        this.openFailed.set(true);
      },
    ));
  }

  /** Opens the workspace again after it failed. Does nothing otherwise. */
  retry(): Promise<void> {
    if (!this.openFailed()) {
      return this.opened ?? Promise.resolve();
    }
    this.opened = undefined;
    this.openFailed.set(false);
    return this.open(this.owner);
  }

  /** Opens a workspace in a new window. Without an opener, or that window would start with a copy of this tab's session. */
  openWindow(wsId: string): void {
    window.open(`${location.pathname}?ws=${encodeURIComponent(wsId)}`, '_blank', 'noopener');
  }

  /** This account's workspaces with messages that aren't open anywhere, last used first. */
  async closed(): Promise<ClosedWorkspace[]> {
    const held = await heldWorkspaces();
    const { wsId: own } = workspaceStore.getValue();
    return this.mine()
      .filter(({ wsId }) => wsId !== own && !held.has(wsId))
      .map(({ wsId, saved }) => ({ wsId, titles: saved.messages.map((m) => m.title), updatedAt: saved.updatedAt }));
  }

  /** Moves the messages of a closed workspace into this one. Does nothing if a tab has opened it in the meantime. */
  async bringHere(wsId: string): Promise<void> {
    await whileFree(wsId, () => {
      const saved = this.mine().find((w) => w.wsId === wsId)?.saved;
      for (const message of saved?.messages ?? []) {
        const { title } = message;
        workspaceStore.update(addEntities({ ...message, id: crypto.randomUUID(), title: uniqueTitle(title) }));
      }
      const last = workspaceStore.query(getAllEntities()).at(-1);
      workspaceStore.update(setActiveId(last?.id ?? null));
      if (this.save()) {
        localStorage.removeItem(PREFIX + wsId);
      }
    });
  }

  /**
   * Moves a message to a workspace of its own, for a new window to open.
   * @returns The workspace's id, or `null` when there was no room to save it.
   */
  popOut(id: string): string | null {
    const message = workspaceStore.query(getEntity(id));
    const wsId = crypto.randomUUID();
    const { lastSettingId } = workspaceStore.getValue();
    if (!message || !this.write(wsId, { messages: [message], activeId: id, lastSettingId })) {
      return null;
    }
    removeMessage(id);
    this.save();
    return wsId;
  }

  private async load(owner: string): Promise<void> {
    this.owner = owner;
    const found = (await this.reopen()) ?? (await this.adopt());
    const wsId = found?.wsId ?? crypto.randomUUID();
    if (!found) {
      await claim(wsId);
    }
    workspaceStore.update(
      setProps({ wsId, lastSettingId: found?.saved.lastSettingId ?? null }),
      setEntities(found?.saved.messages ?? []),
      setActiveId(found?.saved.activeId ?? null),
    );
    // The messages are loaded. The rest is housekeeping, and a failure there mustn't count as one to load them: at
    // worst a reload opens the workspace used last, and old ones stay a little longer.
    try {
      sessionStorage.setItem(TAB_KEY, wsId);
      await this.cleanUp(wsId);
    } catch {
      // Nothing to tell the user.
    }
  }

  /** The workspace this tab had before it was reloaded. A duplicated tab gets a copy of it. */
  private async reopen(): Promise<{ wsId: string; saved: SavedWorkspace } | undefined> {
    const own = this.mine().find(({ wsId }) => wsId === sessionStorage.getItem(TAB_KEY));
    if (!own || (await claim(own.wsId, RELOAD_WAIT))) {
      return own;
    }
    const copy = crypto.randomUUID();
    await claim(copy);
    return { wsId: copy, saved: own.saved };
  }

  /** The workspace this window was opened for, or the last one used. */
  private async adopt(): Promise<{ wsId: string; saved: SavedWorkspace } | undefined> {
    const free = this.mine();
    const first = free.filter(({ wsId }) => wsId === this.requested);
    for (const workspace of [...first, ...free]) {
      if (await claim(workspace.wsId)) {
        return workspace;
      }
    }
    return undefined;
  }

  /**
   * Deletes workspaces that nobody will come back for, whoever they belong to: the empty, the unreadable and those
   * not used for a while. One that a later version of the app wrote stays until it is that old: a tab that still runs
   * this version can't read it, but the user's other tabs can.
   */
  private async cleanUp(own: string): Promise<void> {
    localStorage.removeItem(OLD_SETTINGS_KEY);
    const oldest = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
    for (const { wsId, saved, newer, updatedAt } of readAll()) {
      const unused = updatedAt !== null && updatedAt < oldest;
      if (wsId !== own && (newer ? unused : unused || !saved?.messages.length)) {
        await whileFree(wsId, () => localStorage.removeItem(PREFIX + wsId));
      }
    }
  }

  /** This account's saved workspaces that have messages, last used first. */
  private mine(): { wsId: string; saved: SavedWorkspace }[] {
    return readAll()
      .flatMap(({ wsId, saved }) => (saved?.owner === this.owner && saved.messages.length ? [{ wsId, saved }] : []))
      .sort((a, b) => b.saved.updatedAt - a.saved.updatedAt);
  }

  private save(): boolean {
    const { wsId, lastSettingId, activeId } = workspaceStore.getValue();
    return !wsId || this.write(wsId, { messages: workspaceStore.query(getAllEntities()), activeId, lastSettingId });
  }

  private write(wsId: string, content: Pick<SavedWorkspace, 'messages' | 'activeId' | 'lastSettingId'>): boolean {
    const saved: SavedWorkspace = { version: VERSION, owner: this.owner, updatedAt: Date.now(), ...content };
    try {
      localStorage.setItem(PREFIX + wsId, JSON.stringify(saved));
      this.saveFailed.set(false);
      return true;
    } catch {
      this.saveFailed.set(true);
      return false;
    }
  }
}

/** What is under a workspace's key. */
interface ReadWorkspace {
  /** `null` if this version can't read it. */
  saved: SavedWorkspace | null;
  /** Whether a later version of the app wrote it. */
  newer: boolean;
  /** When it was last used, if it says so. */
  updatedAt: number | null;
}

/** Every workspace in this browser. */
function readAll(): ({ wsId: string } & ReadWorkspace)[] {
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => ({ wsId: key.slice(PREFIX.length), ...parse(localStorage.getItem(key)) }));
}

function parse(json: string | null): ReadWorkspace {
  try {
    const saved = JSON.parse(json ?? 'null') as Partial<SavedWorkspace> | null;
    const updatedAt = typeof saved?.updatedAt === 'number' ? saved.updatedAt : null;
    const readable = saved?.version === VERSION && Array.isArray(saved.messages) && updatedAt !== null;
    return { saved: readable ? (saved as SavedWorkspace) : null, newer: Number(saved?.version) > VERSION, updatedAt };
  } catch {
    return { saved: null, newer: false, updatedAt: null };
  }
}

/*
 * The browser releases a tab's locks when the tab goes away, however that happens. A browser without locks can open
 * one workspace in two tabs; all that have the other features this app uses have them, on HTTPS and on localhost.
 */

/** Takes the lock on a workspace until this tab is gone. Waits up to `wait` milliseconds for it. */
function claim(wsId: string, wait = 0): Promise<boolean> {
  if (!navigator.locks) {
    return Promise.resolve(true);
  }
  const options: LockOptions = wait ? { signal: AbortSignal.timeout(wait) } : { ifAvailable: true };
  return new Promise((resolve) => {
    navigator.locks
      .request(PREFIX + wsId, options, (lock) => {
        resolve(!!lock);
        return lock ? new Promise<void>(() => undefined) : undefined;
      })
      .catch(() => resolve(false));
  });
}

/** Does something with a workspace if no tab has it open, and keeps tabs from opening it meanwhile. */
async function whileFree(wsId: string, action: () => void): Promise<void> {
  if (!navigator.locks) {
    action();
    return;
  }
  await navigator.locks.request(PREFIX + wsId, { ifAvailable: true }, (lock) => {
    if (lock) {
      action();
    }
  });
}

async function heldWorkspaces(): Promise<ReadonlySet<string>> {
  const { held = [] } = (await navigator.locks?.query()) ?? {};
  return new Set(held.map((lock) => (lock.name ?? '').slice(PREFIX.length)));
}
