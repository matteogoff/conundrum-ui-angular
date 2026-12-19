# Cipher UI: state management with Elf (messages)

Status: draft, 2026-12-04; revised 2026-12-18 for several cipher types. Companion to [enigma-ui-plan.md](enigma-ui-plan.md).

## Requirements

- **Messages.** The Messages page has a strip of tabs. Each tab is a **message**: one machine, keyed from one saved
  setting, with its own cipher state, tape and undo history.
- **Saved settings only.** A message always starts from a saved setting. The only key change a message allows is its
  start state (Enigma: the window letters; Caesar: the position and direction), and only before the first letter.
  After that the start state is locked; clearing every letter unlocks it.
- **Independent copies.** Two messages started from the *same* setting are fully independent. Typing in one never moves
  the other's wheels.
- **Browser tabs and windows are isolated too.** Each one gets its own set of messages and never overwrites another
  tab's state.
- **Persistence on this device only.** Reloading the page, or closing and reopening the browser, brings the messages
  back. Nothing about a message is sent to the server for storage.
- **Snapshot plus notice.** A message keeps a frozen copy of its key. If the saved setting is edited later, the message
  shows a banner and the operator chooses whether to re-key.
- **Cipher-agnostic.** The stores hold settings and states of any type. Only the cipher's plug-in reads inside them.

## The isolation problem in today's code

- `ciphersStore` stores `activeId` under `localStorage['conundrum.ciphers']`. Every browser tab shares that key, so whichever tab wrote last wins on the next reload.
- The Elf stores are module-level and shared through federation (`federation.shared.mjs`). That is right *within* one browser tab: the host and remotes see one instance. But it means anything that should vary per message cannot be a single "active" value.

## Stores

The generic stores live in `@conundrum/shared-domain`, under `lib/state/`. Type-specific caches live in their cipher
remote.

| Store | Lives in | One per | Persisted where | Contents |
| --- | --- | --- | --- | --- |
| `ciphers` (existing) | shared-domain | browser tab | **nothing**: drop the persisted `activeId`. The list comes from the API. | Saved settings of every type (`CipherSetting`, with `revision`), request status and cache |
| `CipherRegistry` (built) | cipher-kit | browser tab | nothing | The `GET /api/v2/ciphers` list and each type's load status (loading, ready, unsupported). Signals in the service, not an Elf store: nothing else writes them. |
| `HttpCipherGateway` (built) | cipher-kit | browser tab | nothing: in memory, so a new version of the server is never read through an old catalog | One entry per type from `GET /api/v2/ciphers/{type}/catalog`, kept as `unknown`; the plug-in reads it |
| `settingDraft` (built) | shared-domain | browser tab | `sessionStorage['conundrum.settingDraft']` | The setting in the Settings page's form |
| `workspace` (new) | shared-domain | browser tab | `localStorage['conundrum.ws.<wsId>']` | Message entities, active message id, tab order and the last-used setting id |
| `workspaceIndex` (new) | shared-domain | device | `localStorage['conundrum.ws-index']` | `{ wsId, updatedAt, messageCount, titles[] }` for each workspace, so restore and cleanup don't have to parse every workspace |

**Transient UI state is not stored in Elf.** That covers the held key, the lit lamp, plugboard drag state and the hover highlight. These are component `signal`s inside the plug-in, and none of them should survive a reload.

## Message entity

```ts
/** The fields every cipher setting has. Each plug-in extends it with its own. */
export interface CipherSettingBase {
  id?: string;
  type: string;                         // "Enigma", "Caesar", …
  name: string;
  summary?: string;
  revision?: number;
  date: string;                         // last used
}

export interface Message {
  id: string;                           // crypto.randomUUID()
  title: string;                        // "Shark net", "Shark net #2"
  color: string;                        // tab accent colour
  source: { settingId: string; revision: number };
  type: string;                         // copied from the key, for resolving the plug-in
  key: CipherSettingBase;               // frozen snapshot of the whole setting: the message's own copy
  startState: unknown;                  // plug-in owned; editable only while `tape.input` is empty
  state: unknown;                       // plug-in owned; the state after the last answered key
  tape: { input: string; output: string; marks: TapeMark[] };   // marks: reset, re-key, procedure step
  history: unknown[];                   // states before each key; capped
  pending: string;                      // typed, not yet answered by the API
  epoch: number;                        // +1 on reset / undo / start change / re-key
  procedure?: unknown;                  // plug-in owned, e.g. the Enigma message-key helper's step
  lastTrace?: unknown;                  // plug-in owned, e.g. the Enigma signal path
  createdAt: string;
  updatedAt: string;
}

export const workspaceStore = createStore(
  { name: 'workspace' },
  withProps<{ wsId: string; order: string[]; lastSettingId: string | null }>(
    { wsId: '', order: [], lastSettingId: null }),
  withEntities<Message>(),
  withActiveId(),
);
```

`locked` is derived, not stored: a message is locked when `tape.input` or `pending` is non-empty.

## Repository

`MessagesRepository` lives in shared-domain as a root singleton. Every method takes an **explicit message id**.

```ts
readonly messages: Signal<Message[]>;          // ordered by `order`
readonly active: Signal<Message | undefined>;
readonly stale: Signal<StaleNotice[]>;         // messages whose source revision is behind, or whose setting was deleted
readonly lastSettingId: Signal<string | null>; // preselected in "New message"

open(setting: CipherSettingBase, startState: unknown, title?: string): string;   // saved settings only
close(id: string): void;                       // with an undo toast
rename(id: string, title: string): void;
reorder(ids: string[]): void;
setActive(id: string): void;
setStart(id: string, startState: unknown): boolean;   // refused (false) while locked; bumps epoch
reset(id: string): void;                       // back to the start state; adds a tape mark
undo(id: string): void;                        // drops pending keys first, then pops history
clear(id: string): void;                       // empties the tape and history, which unlocks the start state
rekey(id: string, startState: unknown): void;  // takes the latest revision of the source setting
popOut(id: string): string;                    // moves the message to a new workspace; returns a URL to open
applySteps(id: string, epoch: number, steps: { output: string; state: unknown; trace?: unknown }[]): void;  // MessageSession only
```

The repository never reads inside `key`, `startState`, `state` or `lastTrace`. The page asks the plug-in for a new
message's start state (`plugin.startState(setting)`) and passes it in.

## Keystrokes: `MessageSession`

`MessageSession` is provided **at the `MessageComponent` level** (`providers: [MessageSession]`). Each open tab therefore gets its own instance, which owns:

- **A keystroke queue.** Letters are appended to `pending` straight away, so the tape shows them greyed out. A
  `concatMap` sends whatever is pending in one keys request, with at most one request in flight per message. Different
  messages run in parallel.
- **The plug-in calls.** The session builds the body with `plugin.keysRequest(key, state, pending)`, sends it with
  `CipherGateway.keys(type, body)` (`POST /api/v2/ciphers/{type}/keys`), and turns the answer into steps with
  `plugin.readKeys(response)`. It knows nothing else about the cipher.
- **An epoch guard.** Each request captures `(messageId, epoch)`. If the operator resets, undoes, clears or re-keys while
  a request is in flight, the epoch has moved on, so the late response is dropped and the pending keys are cleared.
- **Lamp timing.** The lamp lights when the response arrives, for the most recent key that is still held down.

The server is stateless: the request carries the setting id plus revision (or the key inline) and the state. The server
keeps nothing about a message, so two messages on the same setting cannot affect each other there either.

## Browser-tab isolation: workspaces

```text
sessionStorage['conundrum.wsId'] ──► wsId         (survives a reload of *this* tab only)
navigator.locks  'conundrum.ws.<wsId>'            (held for the tab's lifetime)
localStorage    'conundrum.ws.<wsId>'             (that workspace's Elf state)
```

`initWorkspace()` runs once per tab. The host calls it from `provideAppInitializer`, and each remote calls it from its standalone bootstrap. Repeat calls do nothing.

1. **Reload** (wsId is in sessionStorage and the lock is free): take the lock, then `persistState(workspaceStore, { key: 'conundrum.ws.' + wsId })` to rehydrate.
2. **Duplicated browser tab** (wsId is in sessionStorage but **another tab already holds the lock**): **fork**. Create a new wsId and deep-copy the messages with new ids, so both tabs start out the same and then diverge.
3. **Fresh tab** (no wsId): use `navigator.locks.query()` to find workspaces whose lock nobody holds, for example after a browser restart. **Adopt** the most recently used one; if there is none, create a new workspace.
4. A **Restore messages…** menu lists the other unclaimed workspaces from `workspaceIndex`. The operator can merge their messages into the current workspace, or open them in a new window (`?ws=<wsId>`).
5. **Pop out**: `popOut(id)` moves the message into a new workspace and opens `?ws=<newId>` in a new window, which adopts it.
6. **Cleanup**: on startup, delete unclaimed workspaces that are empty or older than 30 days.

`persistState` writes but never listens for `storage` events. Since each workspace has its own key, one tab's writes can never land in another tab's state.

**Fallback.** Without `navigator.locks` (very old browsers), use a heartbeat on `BroadcastChannel`: a tab answers "who owns wsId X?" within 100 ms.

## Shared data across tabs

- **Saved settings** are server data that every tab sees. After a create, update or delete, the tab that made the change posts to `BroadcastChannel('conundrum')`: `{ type: 'setting-changed', id, revision }` or `{ type: 'setting-deleted', id }`. Every other tab then updates its `ciphers` store, either with `load(true)` or by upserting that one setting.
- **The catalog** is read-only and loaded per browser tab, so it needs no sync.

## Snapshot plus notice

- **Revisions on the server.** Settings carry an integer `revision` that starts at 1 and goes up by 1 on every PUT. A PUT carrying a stale revision returns **409** (optimistic concurrency). The `date` field (last used) stays separate, so encoding with a setting does *not* bump its revision.
- **`stale`** is computed from two places: the message's `source.revision`, compared with `ciphers` entity `revision`. A deleted setting also counts as stale.
- **Banners:**
  - Edited: "“Shark net” was edited (rev 4 → 5). **Re-key this message** · Keep my copy"
  - Deleted: "“Shark net” was deleted. This message keeps its copy."
- **Re-key** replaces `key`, resets the state to the new setting's start state, and adds a tape mark. Choosing "Keep my copy" hides the banner until the next revision.

## Persistence budget

`localStorage` holds about 5 MB per origin, so:

- Debounce writes: `persistState(..., { source: (s) => s.pipe(debounceTime(250)) })`.
- Cap each message's tape at 20,000 characters, trimming the oldest and adding a mark. Cap `history` at 2,000 entries.
- If that is still not enough, swap `localStorageStrategy` for an IndexedDB strategy (`persistState` accepts async storage). Nothing else would change.

## Settings draft

**Built.** The working copy in the Settings page lives in the `settingDraft` store, behind `SettingDraftRepository`. It is
kept in `sessionStorage`, so it survives navigation and reloads, and every browser tab has its own draft.

- A draft with an `id` is an edit of that saved setting. If the setting was deleted in the meantime, the draft loses its
  `id` and `revision`, and saving creates the setting again.
- Signing out clears the draft.

- The **Test panel** types on the draft inline through the gateway. Its tape is component state, not a message, and is
  never persisted.
- **New message** is offered on saved settings only. A draft must be saved first.
- The shell's "Active cipher" pill becomes "Active message: ‹title›".

## Tests (Vitest)

- `MessagesRepository`: open and close; operations on one id never touch another; `setStart` is refused while locked and
  allowed again after `clear`; the `stale` selector; `lastSettingId`.
- `MessageSession` with a fake plug-in: batching; ordering within a message; parallel messages; a stale epoch is dropped (driven by `HttpTestingController`).
- `initWorkspace`, with `navigator.locks` and the two storages faked: reload, fork on a duplicated tab, adopt on a fresh tab, cleanup.
- `BroadcastChannel` sync: a stub channel; a received `setting-changed` makes the matching message stale.
