# Enigma UI: state management with Elf (channels)

Status: draft, 2026-12-04. Companion to [enigma-ui-plan.md](enigma-ui-plan.md).

## Requirements

- **Channels.** The encrypt-decrypt page has a strip of tabs. Each tab is a **channel**: one machine, keyed from one setting, with its own rotor positions, tape and undo history.
- **Independent copies.** Two channels opened from the *same* setting are fully independent. Typing in one never moves the other's rotors.
- **Browser tabs and windows are isolated too.** Each one gets its own set of channels and never overwrites another tab's state.
- **Persistence on this device.** Reloading the page, or closing and reopening the browser, brings the channels back.
- **Snapshot plus notice.** A channel keeps a frozen copy of its key. If the saved setting is edited later, the channel shows a banner and the operator chooses whether to re-key.

## The isolation problem in today's code

- `ciphersStore` stores `activeId` under `localStorage['conundrum.ciphers']`. Every browser tab shares that key, so whichever tab wrote last wins on the next reload.
- The Elf stores are module-level and shared through federation (`sharedMappings: ['@conundrum/shared-domain']`). That is right *within* one browser tab: the host and remotes see one instance. But it means anything that should vary per channel cannot be a single "active" value.

## Stores

All stores live in `@conundrum/shared-domain`, under `lib/state/`.

| Store | One per | Persisted where | Contents |
| --- | --- | --- | --- |
| `ciphers` (existing) | browser tab | **nothing**: drop the persisted `activeId`. The list comes from the API. | Saved settings (now with `revision`), request status and cache |
| `catalog` (new) | browser tab | `localStorage['conundrum.catalog.v<N>']`. Read-only reference data, so safe to share between tabs. | Models, rotors, reflectors, Greek wheels, ETWs, Uhr table. Fetched from `GET /api/enigma/catalog`. |
| `workspace` (new) | browser tab | `localStorage['conundrum.ws.<wsId>']` | Channel entities, active channel id, tab order, and the Settings Config **draft** |
| `workspaceIndex` (new) | device | `localStorage['conundrum.ws-index']` | `{ wsId, updatedAt, channelCount, titles[] }` for each workspace, so restore and cleanup don't have to parse every workspace |

**Transient UI state is not stored in Elf.** That covers the held key, the lit lamp, plugboard drag state and the hover highlight. These are component `signal`s, and none of them should survive a reload.

## Channel entity

```ts
export type ChannelSource =
  | { kind: 'saved'; settingId: string; revision: number }
  | { kind: 'preset' }
  | { kind: 'draft' };                  // opened from an unsaved Settings Config draft

export interface Channel {
  id: string;                           // crypto.randomUUID()
  title: string;                        // "Shark net", "Shark net #2"
  color: string;                        // tab accent colour
  source: ChannelSource;
  key: EnigmaMachineSetting;            // frozen snapshot: the channel's own copy
  positions: string;                    // window letters, left→right (Greek wheel / settable UKW included)
  tape: { input: string; output: string; marks: TapeMark[] };   // marks: reset, re-key, procedure step
  history: string[];                    // positions before each key; capped
  pending: string;                      // typed, not yet answered by the API
  epoch: number;                        // +1 on reset / undo / hand-turn / re-key
  procedure?: MessageKeyProcedureState; // message-key helper (see plan)
  lastTrace?: SignalTrace;
  createdAt: string;
  updatedAt: string;
}

export const workspaceStore = createStore(
  { name: 'workspace' },
  withProps<{ wsId: string; order: string[]; draft: EnigmaMachineSetting | null }>({ wsId: '', order: [], draft: null }),
  withEntities<Channel>(),
  withActiveId(),
);
```

## Repository

`ChannelsRepository` lives in shared-domain as a root singleton. Every method takes an **explicit channel id**.

```ts
readonly channels: Signal<Channel[]>;         // ordered by `order`
readonly active: Signal<Channel | undefined>;
readonly stale: Signal<StaleNotice[]>;         // channels whose source revision is behind, or whose setting was deleted

open(source: ChannelSource, key: EnigmaMachineSetting, title?: string): string;
duplicate(id: string): string;                 // same key and positions, fresh tape: a second operator on the same net
close(id: string): void;                       // with an undo toast
rename(id: string, title: string): void;
reorder(ids: string[]): void;
setActive(id: string): void;
turnRotor(id: string, wheel: number, delta: number): void;   // bumps epoch
reset(id: string): void;                       // back to the key's start positions; adds a tape mark
undo(id: string): void;                        // drops pending keys first, then pops history
rekey(id: string): void;                       // takes the latest revision of the source setting
popOut(id: string): string;                    // moves the channel to a new workspace; returns a URL to open
applySteps(id: string, epoch: number, steps: KeyStep[]): void;  // called by ChannelSession only
```

## Keystrokes: `ChannelSession`

`ChannelSession` is provided **at the `ChannelComponent` level** (`providers: [ChannelSession]`). Each open tab therefore gets its own instance, which owns:

- **A keystroke queue.** Letters are appended to `pending` straight away, so the tape shows them greyed out. A `concatMap` sends whatever is pending in one `POST /api/enigma/keys`, with at most one request in flight per channel. Different channels run in parallel.
- **An epoch guard.** Each request captures `(channelId, epoch)`. If the operator resets, undoes, turns a rotor by hand or re-keys while a request is in flight, the epoch has moved on, so the late response is dropped and the pending keys are cleared.
- **Lamp timing.** The lamp lights when the response arrives, for the most recent key that is still held down.

The server is stateless: the request carries the key snapshot (or the setting id plus revision) and the positions. The server keeps nothing about a channel, so two channels on the same setting cannot affect each other there either.

## Browser-tab isolation: workspaces

```text
sessionStorage['conundrum.wsId'] ──► wsId         (survives a reload of *this* tab only)
navigator.locks  'conundrum.ws.<wsId>'            (held for the tab's lifetime)
localStorage    'conundrum.ws.<wsId>'             (that workspace's Elf state)
```

`initWorkspace()` runs once per tab. The host calls it from `provideAppInitializer`, and each remote calls it from its standalone bootstrap. Repeat calls do nothing.

1. **Reload** (wsId is in sessionStorage and the lock is free): take the lock, then `persistState(workspaceStore, { key: 'conundrum.ws.' + wsId })` to rehydrate.
2. **Duplicated browser tab** (wsId is in sessionStorage but **another tab already holds the lock**): **fork**. Create a new wsId and deep-copy the channels with new ids, so both tabs start out the same and then diverge.
3. **Fresh tab** (no wsId): use `navigator.locks.query()` to find workspaces whose lock nobody holds, for example after a browser restart. **Adopt** the most recently used one; if there is none, create a new workspace.
4. A **Restore channels…** menu lists the other unclaimed workspaces from `workspaceIndex`. The operator can merge their channels into the current workspace, or open them in a new window (`?ws=<wsId>`).
5. **Pop out**: `popOut(id)` moves the channel into a new workspace and opens `?ws=<newId>` in a new window, which adopts it.
6. **Cleanup**: on startup, delete unclaimed workspaces that are empty or older than 30 days.

`persistState` writes but never listens for `storage` events. Since each workspace has its own key, one tab's writes can never land in another tab's state.

**Fallback.** Without `navigator.locks` (very old browsers), use a heartbeat on `BroadcastChannel`: a tab answers "who owns wsId X?" within 100 ms.

## Shared data across tabs

- **Saved settings** are server data that every tab sees. After a create, update or delete, the tab that made the change posts to `BroadcastChannel('conundrum')`: `{ type: 'setting-changed', id, revision }` or `{ type: 'setting-deleted', id }`. Every other tab then updates its `ciphers` store, either with `load(true)` or by upserting that one setting.
- **The catalog** is shared through its cache key and needs no sync.

## Snapshot plus notice

- **Revisions on the server.** Settings gain an integer `revision` that starts at 1 and goes up by 1 on every PUT. A PUT carrying a stale revision returns **409** (optimistic concurrency). The existing `date` field (last used) stays separate, so encoding with a setting does *not* bump its revision.
- **`stale`** is computed from two places: the channel's `source.revision`, compared with `ciphers` entity `revision`. A deleted setting also counts as stale.
- **Banners:**
  - Edited: "“Shark net” was edited (rev 4 → 5). **Re-key this channel** · Keep my copy"
  - Deleted: "“Shark net” was deleted. This channel keeps its copy. **Save as new setting**"
- **Re-key** replaces `key`, resets the positions to the new start, and adds a tape mark. Choosing "Keep my copy" hides the banner until the next revision.

## Persistence budget

`localStorage` holds about 5 MB per origin, so:

- Debounce writes: `persistState(..., { source: (s) => s.pipe(debounceTime(250)) })`.
- Cap each channel's tape at 20,000 characters, trimming the oldest and adding a mark. Cap `history` at 2,000 entries.
- If that is still not enough, swap `localStorageStrategy` for an IndexedDB strategy (`persistState` accepts async storage). Nothing else would change.

## Settings Config draft

The working copy in the configurator lives in `workspace.draft`. It survives navigation and reloads, and every browser tab has its own draft. From the configurator:

- **Open in new channel** works for saved settings (`source: saved`) and for the unsaved draft (`source: draft`, whose key is sent inline to the API).
- **Use** is renamed to **Open channel**. The shell's "Active cipher" pill becomes "Active channel: ‹title›".

## Tests (Vitest)

- `ChannelsRepository`: open, duplicate and close; operations on one id never touch another; the `stale` selector.
- `ChannelSession`: batching; ordering within a channel; parallel channels; a stale epoch is dropped (driven by `HttpTestingController`).
- `initWorkspace`, with `navigator.locks` and the two storages faked: reload, fork on a duplicated tab, adopt on a fresh tab, cleanup.
- `BroadcastChannel` sync: a stub channel; a received `setting-changed` makes the matching channel stale.
