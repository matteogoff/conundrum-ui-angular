# Cipher UI: state management with Elf (messages)

Status: built (Phase 5), 2026-12-19. Companion to [enigma-ui-plan.md](enigma-ui-plan.md).

## Requirements

- **Messages.** The Messages page has a strip of tabs. Each tab is a **message**: one machine, keyed from one saved
  setting, with its own cipher state, tape and undo history.
- **Saved settings only.** A message always starts from a saved setting. The only key change a message allows is its
  start state (Enigma: the window letters; Caesar: the position and direction), and only before the first letter.
  After that the start state is locked; clearing every letter, or undoing them all, unlocks it.
- **Independent copies.** Two messages started from the *same* setting are fully independent. Typing in one never moves
  the other's wheels.
- **Browser tabs and windows are isolated too.** Each one gets its own set of messages and never overwrites another
  tab's state.
- **Persistence on this device only.** Reloading the page, or closing and reopening the browser, brings the messages
  back. Nothing about a message is sent to the server for storage.
- **Snapshot plus notice.** A message keeps a frozen copy of its key. If the saved setting is edited later, the message
  shows a banner and the operator chooses whether to re-key.
- **Cipher-agnostic.** The stores hold settings and states of any type. Only the cipher's plug-in reads inside them.

## Stores

The generic stores live in `@conundrum/shared-domain`, under `lib/state/`. They are module-level Elf stores, shared
through federation: within one browser tab the host and every remote see the same instance. Type-specific data stays
with the cipher's plug-in.

| Store | Lives in | One per | Persisted where | Contents |
| --- | --- | --- | --- | --- |
| `ciphers` | shared-domain | browser tab | nothing: the list comes from the API | Saved settings of every type, with their `revision`, request status and cache |
| `workspace` | shared-domain | browser tab | `localStorage['conundrum.ws.<wsId>']` | Messages in tab order, the active message and the last-used setting id |
| `settingDraft` | shared-domain | browser tab | `sessionStorage['conundrum.settingDraft']` | The setting in the Settings page's form |
| `CipherRegistry` | cipher-kit | browser tab | nothing | The `GET /api/v2/ciphers` list and each type's load status. Signals in the service, not an Elf store: nothing else writes them. |
| `HttpCipherGateway` | cipher-kit | browser tab | nothing: in memory, and fetched again on each page load. The browser's own cache may answer for up to an hour, so a plug-in must cope with a catalog from just before an update | One entry per type from `GET /api/v2/ciphers/{type}/catalog`, kept as `unknown`; the plug-in reads it |

**Transient UI state is not stored in Elf.** The held key, the lit lamp, a plugboard drag, the text in Paste mode and the
closed message that can still be brought back are component `signal`s. None of them should survive a reload.

## Message entity

[`message.ts`](../../conundrum-ui-angular.client/libs/shared-domain/src/lib/models/message.ts) has the comments.

```ts
export interface Message {
  id: string;                           // crypto.randomUUID()
  title: string;                        // "Shark net", "Shark net #2"
  color: number;                        // which of the tab colours
  source: { settingId: string; name: string; revision?: number };
  key: CipherSettingBase;               // the message's own copy of the whole setting, its type included
  startState: unknown;                  // plug-in owned; editable only while the message has no letters
  state: unknown;                       // plug-in owned; the state after the last answered key
  tape: { input: string; output: string; marks: TapeMark[] };   // marks: reset, re-key, trimmed
  history: unknown[];                   // the state before each key that can be undone; capped
  pending: string;                      // typed, not yet answered by the API
  epoch: number;                        // +1 whenever the machine is moved by anything but a key
  lastStep?: MessageStep;               // the last answered key, with the plug-in's trace
  procedure?: unknown;                  // plug-in owned, e.g. the Enigma message-key helper's letters
  keptRevision?: number;                // "Keep my copy": the revision the user chose not to take over
}
```

- The tab order is the order of the entities.
- `isLocked(message)` is derived, not stored: a message is locked when `tape.input` or `pending` is non-empty.
- Start state, state, trace and procedure are `unknown` here. Only the plug-in reads inside them.

## Repository

`MessagesRepository` is a root singleton. Every method that changes a message takes an **explicit message id**.

| Member | What it does |
| --- | --- |
| `messages`, `active`, `lastSettingId` | Signals |
| `stale` | Signal: the messages whose setting was edited or deleted since they took their copy |
| `open(setting, startState)` | Opens a message on a saved setting and returns its id |
| `close(id)`, `restore(closed)` | Closing hands back what `restore` needs to undo it |
| `setActive`, `rename`, `setProcedure` | |
| `setStart(id, startState)` | Ignored while the message is locked |
| `type(id, letters)`, `answer(id, epoch, steps)` | Letters wait in `pending` until their answers come. An answer for an older `epoch` is dropped. |
| `undo(id)` | Takes back one letter, whether it was answered or not |
| `reset(id)` | Back to the start, with a mark; the tape stays, so the start stays locked |
| `clear(id)` | Empties the tape, which unlocks the start |
| `rekey(id, setting, startState)`, `keepKey(id)` | See [Snapshot plus notice](#snapshot-plus-notice) |

The repository can't work out a start state, because that takes a plug-in. `MessageStarter` in `cipher-kit` does both:
`open(setting)` and `rekey(message, latest)`. The Settings page uses it too, for its **New message** action.

## Keystrokes: `KeyQueue`

`KeyQueue` is one root service in the Messages remote. It watches the messages and sends whatever is pending.

- **One request at a time per message**, because each answer is where the next one starts. Letters typed meanwhile go
  out together in the next request. Different messages don't wait for each other.
- **Nothing is lost by looking away.** The queue isn't tied to a component, so switching tabs or pages doesn't cancel
  anything, and letters that were pending when the page was reloaded go out after it.
- **The plug-in's part** goes through `CipherRunner` in `cipher-kit`: it has the plug-in build the body, sends it through
  `CipherGateway.keys()`, has the plug-in read the answer, and splits more than 500 keys over several requests. Paste mode
  and the Test panel use the same service.
- **An epoch guard.** If the operator undoes, resets, clears or re-keys while a request is under way, the request is
  cancelled, and an answer that still arrives is dropped.
- **Failures.** The letters stay on the tape, greyed out, and a banner says why, with **Try again**. Typing or undoing a
  letter tries again too. An answer without a step for every key is a failure as well: `CipherRunner` refuses it, because
  it can't be laid beside what was typed, and the banner says that the answer didn't match.
- **Lamp timing.** The lamp lights when the answer to the held key arrives and goes out when the key comes up. That is in
  the plug-in's machine view.

The server is stateless: a request carries the whole key and the state, so two messages on the same setting cannot affect
each other there either.

## Browser-tab isolation: workspaces

```text
sessionStorage['conundrum.wsId'] ──► wsId         (survives a reload of *this* tab only)
navigator.locks  'conundrum.ws.<wsId>'            (held for the tab's lifetime)
localStorage    'conundrum.ws.<wsId>'             (that workspace's messages, owner and time of last use)
```

The host calls `WorkspaceService.open(homeAccountId)` as soon as it knows who signed in. A workspace belongs to that
account: another account on the same browser never sees it, and it is still there when its owner signs in again. The
service looks for a workspace in this order:

1. **The one this tab had** (a reload). It waits up to half a second for its former self to let go of the lock. If the lock
   stays taken, this is a **duplicated tab**, which gets a copy under a new id.
2. **The one in the address**, `?ws=<wsId>`, for a popped-out window.
3. **The one used last** whose lock nobody holds, for example after a browser restart.
4. **A new one.**

Then:

- **Restore messages…** lists the account's other workspaces that no tab has open. Their messages can be brought into this
  tab or opened in a new window.
- **Pop out** moves a message into a new workspace and opens `?ws=<newId>` in a new window. The window is opened without
  an opener, so the page can't tell whether the browser blocked it. A notice says where the message went, and eight
  seconds later the restore list is read again: a workspace that no window claimed shows up there.
- The restore list is also read again whenever the window gets the focus back, because other tabs come and go. Not in
  those eight seconds, though: a workspace on its way to a new window would look like a closed one.
- **Cleanup**: each start deletes unclaimed workspaces that are empty, unreadable, or older than 30 days. A workspace
  written by a later version of the app is deleted only for its age, so that a tab still running the old version can't
  delete what a newer tab saved.
- **If storage can't be read** (the browser blocks it for the site), `open` doesn't reject: it logs the reason and sets
  `openFailed`. The Messages page says so and offers **Try again**, and so does the Settings page, where **New message**
  stays off until then.
- A browser without `navigator.locks` can open one workspace in two tabs. Every browser that runs the rest of the app has
  them, on HTTPS and on localhost, so there is no fallback.

## Shared data across tabs

**Saved settings** are server data that every tab sees. After a create, update or delete, `CiphersRepository` posts the
setting's id (`setting-saved` or `setting-deleted`) to `BroadcastChannel('conundrum')`. The other tabs fetch a saved
setting from the server again, or take a deleted one out of their `ciphers` store. Only the id crosses between tabs, so
a tab signed in with another account gets a 404 and ignores the notice.

## Snapshot plus notice

- **Revisions on the server.** Settings carry an integer `revision` that starts at 1 and goes up by 1 on every PUT. A PUT
  carrying a stale revision returns **409** (optimistic concurrency).
- **`stale`** compares the message's `source.revision` with the setting in `ciphers`. A setting that isn't there any more
  was deleted; one that hasn't loaded yet counts as neither.
- **Banners:**
  - Edited: "“Shark net” was edited after this message took its copy. **Re-key this message** · **Keep my copy**"
  - Deleted: "“Shark net” was deleted. This message keeps its copy."
- **Re-key** replaces the key, starts the machine at the new setting's start, and marks the tape. **Keep my copy** hides
  the banner until the next revision.

## Persistence budget

`localStorage` holds about 5 MB per origin, so:

- Writes wait for a pause of 250 ms in the typing, and happen at once when the page goes away.
- A tape keeps its last 20,000 characters, with a mark where older ones were removed. Undo goes back 2,000 letters.
- If the browser has no room left, the page says so.

The service writes the workspace itself rather than through Elf's `persistState`, because the key isn't known until the
user has signed in.

## Settings draft

The working copy in the Settings page lives in the `settingDraft` store, behind `SettingDraftRepository`. It is
kept in `sessionStorage`, so it survives navigation and reloads, and every browser tab has its own draft.

- A draft with an `id` is an edit of that saved setting. If the setting was deleted in the meantime, the draft loses its
  `id` and `revision`, and saving creates the setting again.
- Signing out clears the draft.
- The **Test panel** types on the draft inline through the gateway. Its tape is component state, not a message, and is
  never persisted.
- **New message** is offered on saved settings only. A draft must be saved first.

## Tests (Vitest)

- `messages.repository.spec.ts`: opening and closing; changes to one message never touch another; the lock; late answers;
  undo, reset, clear and re-key; the stale notice.
- `workspace.service.spec.ts`, with the locks faked: reload, duplicated tab, adopting, restoring, popping out, cleanup,
  another account, a full storage.
- `ciphers.repository.spec.ts`: saves and deletes in another tab.
- `cipher-runner.spec.ts` with a made-up cipher: long texts split over requests, starting and re-keying messages.
- The Messages page's spec: the key queue through the page, with fast typing, failures and switching tabs.
