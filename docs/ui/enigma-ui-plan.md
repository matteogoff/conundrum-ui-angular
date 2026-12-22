# Cipher UI: plan (Enigma and Caesar)

Status: phases 1 to 5 are built (checked 2026-12-19). What is left of phase 6 is on the
[pending work](../architecture/pending.md) list. First drafted 2026-12-03; revised 2026-12-18 for several cipher types
(see [Multi-cipher revision](#multi-cipher-revision-2026-12-18)).
Mockup: [`enigma-ui-mockup.html`](enigma-ui-mockup.html). Open it in a browser. Tick **Component map** in the header to see
which component each region became. User guide: [user-guide.md](user-guide.md).

## Decisions so far

| Topic | Decision |
| --- | --- |
| Visual style | Modern and flat, dark theme, driven by CSS custom properties (no UI library) |
| Cipher types | **Enigma**, **Caesar** (a fixed or a moving shift) and **Vigenère** with four relatives, added later ([plan](caesar-and-vigenere-plan.md)). New types are added as a server handler plus a client remote, with no change to the shell. |
| Machine models | Enigma I (with UKW-D and Uhr), M3, M4, Enigma D, K, Swiss-K, Railway (physical and Bletchley wirings), Zählwerk G31/A28, G-312, G-260, Enigma T. Wirings, stepping rules and test vectors: [enigma-models-reference.md](enigma-models-reference.md) |
| Engine accuracy | Make `Conundrum.Core` historically accurate. Existing stored settings may change ciphertext; rotor storage order switches to left→right with a document migration |
| Where encryption runs | On the server only, through Core. A browser engine is on hold (R2). |
| Page structure | **Settings** is the only page that creates or changes a cipher setting. **Messages** starts each message from a saved setting and never edits a key. |
| Cipher plug-ins | One **federated remote per cipher type** (`cipherEnigma`, `cipherCaesar`). Each exposes a plug-in: its configurator, machine view, summary and defaults. The shell and the Settings and Messages pages resolve the plug-in by the `type` the server returns, and know nothing else about the cipher. |
| State | Elf. Each open message is a tab with its own key snapshot, opaque cipher state, tape and undo, kept on this device only. Each browser tab owns a persisted **workspace**; duplicated tabs fork. Saved-setting edits raise a re-key notice. Design: [enigma-ui-state.md](enigma-ui-state.md) |
| Message-key procedure | A guided Sending/Receiving helper inside the Enigma machine view (Grundstellung → indicator → set rotors) |
| Phones | Supported: single column, smaller keys and wheels, scrolling tab strip |
| Architecture | Overview of the parts and patterns: [../architecture/overview.html](../architecture/overview.html). SOLID, factories, data models and keyed-DI strategies: [../architecture/api.html](../architecture/api.html). State and components: [../architecture/ux.html](../architecture/ux.html) |

The mockup (v3) shows the Settings and Messages pages with Enigma and Caesar plug-ins, the Test panel and the start
lock. Its Enigma demo engine passes every tier A/B vector in the reference, including the Uhr, UKW-D, G-312 and Tirpitz
messages; its Caesar demo engine matches Core with a step of 1, the only one it has, and round-trips from every start.

## Multi-cipher revision (2026-12-18)

Four requirements widened the plan from an Enigma UI to a UI for several cipher types. The questions they raised, and
the answers, are in the review doc
[Conundrum plan revision: questions and concerns](https://claude.ai/artifact/Ra7aRMxPNfH5sDYLVQXzaY); the answers are
also listed under [Resolved questions](#resolved-questions).

| # | Requirement | How the plan meets it |
| --- | --- | --- |
| R1 | Configuring cipher settings is separate from the encrypt page. Users set up settings in advance, then start each new message from one. | The Settings page owns every key change and has a **Test** panel. Messages opens tabs from saved settings only; start positions can change only before the first letter. Phases 4 and 5. |
| R2 | Keep the API encrypt; plan a TypeScript engine that runs in the browser. | **On hold.** `/api/encrypt` stays. The client talks to the server through a `CipherGateway` interface with one HTTP implementation, so a browser engine can be added later behind it. |
| R3 | Add Caesar ciphers. | Caesar becomes a second type end to end: Core (`Decode`, validator, vectors), API (DTO, presets, keys handler) and a `cipherCaesar` remote. Phases 2c and 3. |
| R4 | The client resolves UI components through DI by the cipher type from the server, and knows as little as possible about each type. | `GET /api/v2/ciphers` lists the types and names each one's remote. A shared `CipherRegistry` loads the remote's plug-in and the pages render its components. Phases 2b and 3. |

## What the real machine does (Enigma UI requirements)

- **Models**
  - **Enigma I** (Army and Air Force): 3 of rotors I–V, reflector A, B or C.
  - **M3** (Navy): 3 of rotors I–VIII; VI–VIII are navy-only and have two notches, Z and M. Reflector B or C.
  - **M4** (U-boats, 1942): adds a 4th **Greek wheel** (β or γ) to the left of the three rotors, plus a **thin reflector** (B or C thin). The Greek wheel never steps, but the operator can set its ring and position. M4 with B-thin and β at A/A behaves exactly like M3 with reflector B.
- **Key-sheet settings**:
  - wheel order (Walzenlage), left to right
  - ring setting (Ringstellung) per rotor, shown as 01–26 or A–Z
  - start position (Grundstellung), the letters showing in the windows
  - plugboard (Steckerbrett): letter pairs, 10 cables by convention and at most 13
- **Stepping**: the right rotor steps before every key is encoded.
  - When the right rotor *leaves* its notch letter (I→Q, II→E, III→V, IV→J, V→Z, VI–VIII→Z and M), the middle rotor steps.
  - **Double-step**: when the middle rotor is itself on its notch, it steps again together with the left rotor. Example: ADU → ADV → AEW → BFX.
- **Signal path**: key → plugboard → R → M → L → (Greek) → reflector → (Greek) → L → M → R → plugboard → lamp.
  - The machine is reciprocal, so the same settings both encrypt and decrypt.
  - A letter never encrypts to itself.
- **Layout**: keyboard, lampboard and plugboard all use the QWERTZ rows `QWERTZUIO / ASDFGHJK / PYXCVBNML`. A lamp stays lit only while its key is held down.

**Test vectors** (the mockup's demo engine passes all of these, so use them in Core tests too):

| Setting | Input | Expected |
| --- | --- | --- |
| I-II-III, UKW B, rings 01 01 01, start AAA | `AAAAA` | `BDZGO` |
| Same, rings 02 02 02 | `AAAAA` | `EWTYX` |
| Positions from ADU | 3 key presses | ADV, AEW, BFX |
| M4: B-thin, β, rings AAAA, start AAAA | `AAAAA` | `BDZGO` |
| 1930 manual: Enigma I, UKW A, II-I-III, rings 24 13 22, plugs `AM FI NV PS TU WZ`, start `ABL` | `GCDSE AHUGW…` | `FEIND LIQEI NFANT…` |
| 1941 "Barbarossa": UKW B, II-IV-V, rings 02 21 12, plugs `AV BS CG DL FU HZ IN KM OW RX`, start `BLA` | `EDPUD NRGYS…` | `AUFKL XABTE ILUNG…` |

## The Caesar cipher (as Core implements it)

- A setting is a 26-letter substitution `map`, a `startingPosition` (a letter A–Z; A is offset 0) and a `step` from 0
  to 25.
- The offset **advances by `step` before every letter**. With 0 it stays fixed, as in Caesar's own cipher. With 1, which
  a setting without a `step` means, the same plaintext letter encrypts differently each time.
- In general it is **not reciprocal**: encrypting the ciphertext again doesn't give the plaintext. Decrypting needs its own
  direction, so the Caesar machine view has an **Encrypt / Decrypt** switch, and Core gains a `Decode`.
- The classic shift, ROT13, Atbash and keyword alphabets are presets
  ([Caesar and Vigenère plan](caesar-and-vigenere-plan.md), [D-7](../architecture/decisions.md)).

## Where we are today (gaps)

- **Core**:
  - Enigma: Phase 1 is built (accurate stepping, rings, catalog, strategies, traced encoding).
  - Caesar: built (`Decode`, validator, bypass characters, vectors). (Its identifiers were renamed from `Ceasar` on
    2026-12-18; the persisted type was always `"Caesar"`.)
- **Server**:
  - Phases 2 to 2c are built: routes, handlers and setting shapes for Enigma and Caesar. The client uses the type list,
    the catalogs, and `keys` for messages and the Settings page's Test panel. It no longer calls `/api/encrypt`, which
    stays for other callers.
- **Client**:
  - Phases 3 and 4 are built: the plug-in contract, both cipher remotes, and a settings-config page that creates, edits
    and tests settings of any type through them. The Enigma configurator sets every part of every model in the catalog.
  - Phase 5 is built: the Messages page, with the machine views on it. What is left is the rest of Phase 6.

## Plan by layer

Order: 2a → 2b → 2c (server and Core contracts), then 3 → 4 → 5 (client), with 6 running alongside each phase.

### Phase 1: Core accuracy (separate `Conundrum.Core` repo)

**Status: built** (Core PRs up to #12). Strategies for the variation points (`IEntryWheel`, `IStepper`, `IReflector`,
`IPlugboard`), the `EnigmaCatalog`, traced encoding, and the tier A/B vectors as the test suite.

### Phase 2: Server API (Enigma)

**Status: built** (app PR #7). Settings carry `model`, `uhr`, `revision` and the reflector's position, ring and UKW-D
pairs; a stale PUT answers 409. `POST …/keys` is stateless: the request carries the setting (inline or by id) and the
wheel positions, and the response returns each step with its trace. Details: the server
[README](../../conundrum-ui-angular.Server/README.md).

### Phase 2a: Generic routes

**Status: built**, together with 2b. Renamed while no client used the routes (Q22):

| Was | Is now |
| --- | --- |
| `GET /api/v2/enigma/catalog` | `GET /api/v2/ciphers/{type}/catalog` |
| `POST /api/v2/enigma/keys` | `POST /api/v2/ciphers/{type}/keys` |

- `{type}` is the setting discriminator (`Enigma`, `Caesar`), matched case-insensitively. An unknown type answers 404
  with a ProblemDetails body.
- `POST /api/encrypt` and `/api/ciphersettings` keep their routes.

### Phase 2b: Cipher registry (server)

**Status: built**, in the server's `Ciphers/` folder. How to add a type: the server
[CLAUDE.md](../../conundrum-ui-angular.Server/CLAUDE.md).

- **`GET /api/v2/ciphers`** lists the supported types. A type is registered with its handlers, so the API never
  advertises one it can't handle:

  ```json
  [
    { "type": "Enigma", "displayName": "Enigma", "remote": "cipherEnigma", "reciprocal": true },
    { "type": "Caesar", "displayName": "Caesar", "remote": "cipherCaesar", "reciprocal": false }
  ]
  ```

  `remote` is the federation remote name. The host's federation manifest maps it to a URL per environment, so the server
  never knows where the client is deployed.
- **Keyed handlers** (Q23), registered once per type and resolved by the route's `{type}`:
  - `ICipherCatalogProvider`: the type's reference data (Enigma: models, rotors, reflectors, Uhr table; Caesar: presets and affine alphabets).
  - `ICipherKeysHandler`: runs a batch of key presses through Core and returns the steps.
  - `ICipherSettingMapper`: converts a setting of that type between its JSON and domain shapes, and validates it before
    save or use with Core's validator for that type. (Planned as a separate `ICipherSettingValidator`; mapping and
    validating turned out to be one step.)
  - `CipherKeysHandler<…>` is the shared base of the keys handlers: it finds the setting, checks its revision and records
    its use, so a type only writes the code that runs its machine.
  - One `AddCipher<…>("Enigma", …)` call registers a type's descriptor and services. A `CipherTypeRegistry`
    builds the `GET /api/v2/ciphers` list from the registered descriptors. It also turns the route's `{type}`, matched
    case-insensitively, into the canonical key (`enigma` → `Enigma`) before resolving a keyed handler, because keyed DI
    keys are exact strings.
- **Polymorphic setting DTOs**: `CipherSettingDto` is an abstract base (`id`, `type`, `name`, `summary`, `date`,
  `revision`, `bypassCharacters`) with `EnigmaSettingDto` (the same fields as before on the wire) and `CaesarSettingDto`.
  `type` is the JSON discriminator. Today's Enigma JSON already carries `"type": "Enigma"`, so existing clients keep
  working.
  - A custom converter (`CipherSettingDtoConverter`) finds `type` wherever it is in the object. .NET 8's
    `[JsonPolymorphic]` needs it to be the *first* property.
  - A missing `type` reads as `Enigma`, as today.
- **Keys request/response** stay per type: the route picks the handler, and the handler owns its body shape. The
  client's gateway passes the body through untyped; the plug-in builds and reads it.
- **The settings repository** stores any registered type. Stored documents of other types are hidden rather than failing
  the list.

### Phase 2c: Caesar in Core and the API

**Status: built** (Core PR #14, then the server).

- **Core** (Core PR):
  1. ~~Rename `Ceasar` to `Caesar`~~: **done** 2026-12-18 (Core `dev` 2d168c6, PR #13 to `main`; app `main` 98e8e0a).
  2. Add `Decode`, which steps the offset the same way and inverts the map.
  3. Add a validator: `map` is a permutation of A–Z; `startingPosition` is a letter A–Z; no bypass character is a letter
     A–Z (it would look like an encoded one, so the message couldn't be decoded).
  4. Add `BypassCharacters` to `CaesarMachineSetting` and honour them in `CaesarMachine`.
  5. Add test vectors, including encode → decode round trips and bypass characters.
- **Server**:
  - `CaesarSettingDto` (`map`, `startingPosition`), its Mongo mapping (already present) and conversions.
  - `CaesarCatalogProvider`: the presets Identity, Trithemius (identity from Z, so the first shift is 0) and Reversed.
  - `CaesarKeysHandler`: request `{ cipherSettingId? | setting?, revision?, position?, direction: "encrypt" | "decrypt", input }`;
    response `{ steps: [{ input, output, position }], position }`, where `position` is the current offset letter.
  - `/api/ciphersettings` accepts and returns Caesar settings. `/api/encrypt` stays Enigma-only (R2).
  - A PUT that would change a stored setting's type answers 400. Messages keep state that only fits the type they were
    started with.
  - Unit and integration tests for both types on every v2 route, plus a 404 for an unknown type.

### Phase 3: Client foundations

**Status: built.** How to add a cipher remote: the client [CLAUDE.md](../../conundrum-ui-angular.client/CLAUDE.md). What
changed from the plan while building it:

- **Shared parts.** `LetterWheelComponent` and `KeyboardComponent` live in `cipher-kit`, because both ciphers use them.
  The wheel replaces the planned `RotorWheelComponent`.
- **The contract** gives the catalog to the machine view and to `startState()`: whether an Enigma's reflector can be
  set depends on its model. `readKeys()` takes the state the request started from and returns every step of the batch.
- **`loadRemoteModule` is injected** (`provideCipherKit({ loadRemoteModule })`). The federation runtime keeps its state
  per copy, so a copy inside `cipher-kit` would know no remotes.
- **Host components** create the plug-in's component with input and output bindings. `NgComponentOutlet` can't relay
  outputs.
- **Design tokens** live in `libs/cipher-kit/styles/theme.css`, which every project lists in its `styles`. That makes
  `var(--token, fallback)` unnecessary.
- **Sharing is set in one place**, `federation.shared.mjs`, so no remote can leave a library out. This replaces the check
  planned in Phase 6.
- **Catalogs** are cached in memory, not `localStorage`: they load once per page visit, and can't go stale.
- **Moved to later phases**: the `workspace` store (its draft to Phase 4, the messages to Phase 5), the nav labels (with
  the pages that earn them), and the message-key helper and Zählwerk counter (Phase 5).
- **Already done from Phase 4**: the Settings page is generic, with a type picker, type badges and `summarize()` lines.

**Federation layout.** Two new remotes, one per cipher type, next to the two page remotes:

| Remote (project) | Name | Port | Exposes | Holds |
| --- | --- | --- | --- | --- |
| host | `conundrum-ui-angular.client` | 50700 | | Shell, nav, sign-in, `initFederation` |
| `apps/settings-config` | `settingsConfig` | 50720 | `./Routes` | The generic **Settings** page |
| `apps/encrypt-decrypt` | `encryptDecrypt` | 50710 | `./Routes` | The generic **Messages** page |
| `apps/cipher-enigma` | `cipherEnigma` | 50730 | `./Plugin` | Everything Enigma: configurator, machine view, models and catalog types, message-key helper |
| `apps/cipher-caesar` | `cipherCaesar` | 50740 | `./Plugin` | Everything Caesar: configurator, machine view, models |

The page remotes keep their project names, so the E2E suites and the wiring listed in the client CLAUDE.md don't move.
Only their nav labels change (Settings, Messages). Adding a remote touches the same places as today: both federation
manifests, the Dockerfile and deploy script, `npm start`, and the VS Code tasks.

**`libs/cipher-kit`** (shared through federation as a singleton like `shared-domain`):

- **The plug-in contract**:

  ```ts
  export interface CipherPlugin<TSetting extends CipherSettingBase = CipherSettingBase, TState = unknown, TCatalog = unknown> {
    readonly type: string;                                  // matches the server's discriminator
    readonly configurator: Type<CipherConfigurator<TSetting, TCatalog>>;   // inputs: setting, catalog; output: settingChange
    readonly machine: Type<CipherMachineView<TSetting, TState, TCatalog>>; // inputs: message, catalog, locked, typing; outputs: press, setStart
    summarize(setting: TSetting): string;                   // the one-line key-sheet summary
    newSetting(catalog: TCatalog): TSetting;                // defaults for "New setting"
    startState(setting: TSetting, catalog: TCatalog): TState; // e.g. the window letters, or the Caesar position
    keysRequest(key: TSetting, state: TState, input: string, options?: CipherKeysOptions): unknown;
    readKeys(response: unknown, from: TState): CipherKeyStep<TState>[]; // each: input, output, state, trace?
  }
  ```

  Each remote's `./Plugin` exports one `CipherPlugin` object. The contract has no Enigma or Caesar words in it.
- **`CipherRegistry`** (root singleton): loads `GET /api/v2/ciphers` once, then `resolve(type)` calls
  `loadRemoteModule(descriptor.remote, './Plugin')` and caches the plug-in. A type with no descriptor, or whose remote is
  missing from the manifest or fails to load, resolves to **unsupported** (Q20): it is listed but disabled, as "Not
  supported in this version".
- **`CipherGateway`** (abstract) and **`HttpCipherGateway`**: `catalog(type)` → `GET /api/v2/ciphers/{type}/catalog`
  (cached per type); `keys(type, body)` → `POST /api/v2/ciphers/{type}/keys`. A browser engine would be a second
  implementation (R2, on hold).
- **Host components**: `CipherConfiguratorHost` takes a setting and `CipherMachineHost` a message. Each resolves the
  plug-in for its type, loads the catalog and renders the plug-in's component, passing inputs and relaying outputs. While
  loading they say so; for an unsupported type they show a notice, and if loading fails they offer to try again.

**`libs/shared-domain`** becomes type-agnostic (Q21):

- Keeps only `CipherSettingBase` (`id`, `type`, `name`, `summary`, `revision`, `date`, `bypassCharacters`), the generic
  settings CRUD in `CipherApiService`, and the Elf stores (`ciphers`, `settingDraft`, `workspace`; see the state design).
- `EnigmaMachineSetting`, the Enigma catalog types and the settings-config factory move into `apps/cipher-enigma`.

**Enigma UI components** (inside `apps/cipher-enigma`): presentational, standalone, OnPush, with signal inputs and outputs.

- `LetterWheelComponent` (in `cipher-kit`): a thumbwheel with `role="spinbutton"`; responds to scroll, drag, ↑/↓, letter jump, and the ▲/▼ buttons.
- `PlugboardComponent`: QWERTZ sockets with SVG cables. Drag or click two sockets to connect, click a plugged socket to unplug, hover to highlight a cable. Emits `string[]` pairs.
- `LampboardComponent` and `KeyboardComponent` (in `cipher-kit`): QWERTZ, pointer and physical-keyboard input, lamp lit while the key is held.
- `SignalPathComponent`: draws the stage trace returned by the API.
- `RotorSlotComponent` and `KeySheetPipe`. The Enigma catalog comes from the shared `catalog` cache in `cipher-kit`
  (one entry per type); the plug-in only adds typed selectors over it, not a store of its own.

**Design tokens**: `:root` custom properties (colours, radius, fonts) in `cipher-kit`'s `theme.css`. Every project loads
it, so remotes look right when served on their own too. The palette is the one in the mockup.

**Nx module boundaries** (enforced by lint tags):

- `type:page` (settings-config, encrypt-decrypt) and the host may import `cipher-kit` and `shared-domain`, never a cipher remote.
- `type:cipher` (cipher-enigma, cipher-caesar) may import `cipher-kit` and `shared-domain`, never each other or a page.

In the code the host is `type:host` and both libraries are `type:lib`; every tag may import only `type:lib`.

### Phase 4: Settings (settings-config remote)

**Status: built.** What changed from the plan while building it:

- **The draft has its own store**, `settingDraft`, in `sessionStorage`. That is per browser tab and survives a reload
  without the `workspace` store, which Phase 5 can then keep for messages. Signing out clears it. If the setting that a
  draft edits was deleted meanwhile, the draft becomes a new setting.
- **Rotors are dragged with the browser's own drag and drop**, so there is no `@angular/cdk`. It doesn't work on touch
  screens; clicking a slot and then a rotor does.
- **Changing a part sends only its name.** The server fills in the wirings from the model. `machine-parts.ts` keeps the
  setting valid on every change of model or reflector: the M4 gains its Greek wheel, and loses it to the UKW-D.
- **New message** made the setting the active cipher and opened Encrypt / Decrypt, and was off for Caesar, because that
  page couldn't decrypt with a cipher that isn't reciprocal. Phase 5 replaced both: it opens Messages with a message on
  the setting, for either type.
- **The Test panel** presses all its letters again on every change, from the setting's start. It shows what the server
  says about a setting that can't run yet, such as a UKW-D with 11 cables.
- **The nav labels** stayed until Phase 5, so that both pages were renamed at once.

The generic page. Everything type-specific comes from the plug-in.

- **Saved settings list**: every setting the user owns, of any type, with a type badge and the plug-in's `summarize()`
  line. Actions per item: **Edit**, **New message** (starts a message from that setting and opens Messages; Q5) and **Delete**.
  Unsupported types show disabled.
- **New setting**: pick a type from the registry, then the plug-in's `newSetting()` fills the form.
- **Form**: the host owns **Name** and **Summary**; the plug-in's configurator renders below them and emits the setting
  as it changes. **Save setting** / **Save changes** / **Cancel** send the revision; a 409 offers to reload the latest.
- **Test panel** (Q4): type a few letters and see the output, using the unsaved draft inline through the gateway. It never
  creates a message, and clearing it resets to the start state.
- **Draft**: the working copy lives in the `settingDraft` store, so it survives navigation and reloads, per browser tab.

**Enigma configurator** (in the plug-in; see the mockup):

- **Model** cards, grouped, with capability facts.
- **Wheels**: a rotor box and slots (drag and drop, or click a slot then click a rotor); reflector and
  Greek-wheel pickers; per-slot Ring and Start wheels; an A–Z / 01–26 display toggle. The reflector slot adapts to the
  model: a fixed list, settable with ring and position wheels, or UKW-D with its own 24-socket board in GAF labels.
- **Plugboard**: Random 10 and Clear buttons, plus a counter; an Uhr toggle with a 00–39 dial and numbered 1a/1b plugs.

**Caesar configurator**: the 26-letter map (with preset and Random buttons, a keyword box and a multiplier list that fill it,
and an A–Z strip showing each pairing), the starting position as a letter wheel, the step, and the bypass characters.

**Keep the E2E and spec contract**: the heading "Cipher Settings Config"; the labels "Name", "Summary", "Starting
positions" and "Plugboard pairs" (the Enigma text inputs stay and sync both ways with the wheels and the plugboard); "Save
setting" / "Save changes" / "Cancel"; `.ok` showing `Saved “…”.`; and the `Saved settings` fieldset/legend with a
"Delete" button on each item.

### Phase 5: Messages (encrypt-decrypt remote)

**Status: built.** What changed from the plan while building it (the [state design](enigma-ui-state.md) describes the
stores as built):

- **One `KeyQueue` for all messages** instead of a `MessageSession` per open tab, so that switching tabs or pages never
  drops a letter. Letters the server didn't answer stay on the tape with **Try again**.
- **No workspace index.** The workspaces are found by their `localStorage` keys, which leaves nothing to get out of step.
  There is no fallback for browsers without `navigator.locks`.
- **A workspace belongs to an account.** Signing out keeps the messages, and the next account on that browser doesn't see
  them. So the host opens the workspace once it knows who signed in, not in an app initializer.
- **Tabs can't be reordered.** Nobody asked for it; the order is the order of opening.
- **The plug-in contract grew**: the machine view has a `typing` input (off while pasting, which hides the keys, lamps and
  trace) and may have a `procedureChange` output for something to keep with the message.
- **The message-key helper** is a panel that opens under the Enigma windows. It works out the indicator beside the
  machine, so nothing of it goes on the tape. Afterwards the header to send stays in view. On a model with a settable
  reflector its letters include the reflector's window.
- **The counter** shows on the models with a cog-wheel drive. The client counts, because the server has no use for it.
- **The link to Settings** is in the page's toolbar. A plug-in knows no routes, so its plugboard strip has none.
- **Pasted spaces and line ends are dropped**, unless the setting lets a space through. A tape with such characters on
  it isn't written in groups of five, since a space there means something.
- **Fast typing**: pressing a key before the last one is up no longer loses it.
- **No "last used" date.** A message sends its own copy of the key, so the server can't tell which setting it came from.
  The list in **+ New message** puts the last-used one first from what this browser knows.

The generic page. The plug-in's machine view does the drawing; the page owns the message lifecycle.

- **Tab strip** (Q2): one tab per open message, with **+ New message**, **Pop out**, and **Close** with undo. A new
  message picks a saved setting; the last-used setting is preselected (Q6). There are no messages from unsaved drafts,
  and no duplicating a message.
- **Start positions** (Q3): the setting supplies everything else. Before the first letter, the operator may change the
  message's start state, through the Enigma message-key helper or by turning the wheels. After the first letter the
  start state is locked; clearing every letter (or undoing them all) unlocks it. The letters typed inside the
  message-key helper are not message letters and don't lock it. The page enforces the lock (`locked` input), not the plug-in.
- **Machine view**: the plug-in's component.
  - Enigma: reflector badge and rotor windows, an event line ("Turnover…", "Double step!"), lampboard, keyboard, a
    read-only plugboard strip, the signal path (forward in amber, return in cyan, chips per
    stage), the message-key helper, a Zählwerk counter for G models, and the settable-UKW window where the model has one.
  - Caesar: the alphabet strip with the current offset highlighted, a keyboard, and an **Encrypt / Decrypt** switch
    (Caesar isn't reciprocal). The switch is part of the start state, so it locks with the wheels.
- **Tape** (generic): input and output in 5-letter groups, plus Undo (Backspace), Copy output and Clear. Undo pops a
  client-side history of states; this is state, not cipher logic. Marks show resets and re-keys.
- **Stale-key banner**: when the saved setting has a newer revision, or was deleted (see the state design).
- **Paste mode** (generic): a `Message` box and an `Encode` button. It runs the whole text from the message's start and
  leaves the tape alone.
- **Persistence** (Q1): messages live in this browser's `localStorage`, per workspace. Nothing about a message is
  stored on the server.

### Phase 6: tests and accessibility

**Status: partly built** (checked against the code 2026-12-19). What is left is marked **to do** below, and is on the
[pending work](../architecture/pending.md) list.

- **Server** (done): keyed-handler resolution, `GET /api/v2/ciphers`, polymorphic DTO round trips (discriminator anywhere
  in the body), Caesar keys in both directions, 404 for an unknown type.
- **Vitest** (done):
  - `CipherRegistry`: resolves and caches; an unknown type and a remote that fails to load both give unsupported.
  - Host components render a fake plug-in and relay its outputs.
  - The start-state lock: locked after one letter, unlocked after Clear.
  - Enigma plug-in: wheel keyboard handling and aria values; plugboard rules (no letter reused, max 13, unplug).
  - Key queue and batching; workspace init (reload / fork / adopt); BroadcastChannel sync.
  - Update the existing entry specs.
- **Federation sharing**: no check needed. Every app's config comes from `federation.shared.mjs`, which lists
  `@conundrum/cipher-kit` and `@conundrum/shared-domain`. (A remote that bundled its own copy would get an empty registry
  and find no plug-ins, silently.)
- **E2E**:
  - `SettingsConfigPage`: a Caesar setting, and an M4 built and tried before saving (done). **To do:** plugging cables by
    clicking.
  - `MessagesPage`: an Enigma round trip, the start lock (which turns a wheel), Paste mode, reload, and closing with
    undo, and a Caesar encrypt → decrypt round trip (done). **To do:** the 1941 message.
  - **To do:** a phone viewport.
  - The UI suite's sign-in (done): `CONUNDRUM_E2E_TEST_SIGN_IN=true` signs the browser in without Microsoft
    (`TestSignIn.cs`).
- **Accessibility** (built):
  - wheels are spinbuttons
  - the "Plugboard pairs" text field is the keyboard alternative to dragging cables
  - the tape is an `aria-live` region
  - honour `prefers-reduced-motion`
  - **To do:** an automated check, and keyboard-only scenarios, so these stay true.

## Resolved questions

1. Rotor order → left→right in storage, with a migration.
2. Existing settings may change ciphertext.
3. Extra models and attachments → all in scope (see the decisions table).
4. Message-key helper → yes, built into the Enigma machine view.
5. Phones → yes.
6. Swiss-K → the unmodified Air Force machine; the Army stepping change stays out until a primary source settles it.
7. Railway → physical K438 wiring is the default model; the Bletchley reconstruction is a separate model.
8. Uhr → the position is entered and shown as both the number and the 4-letter code (two bigrams, tens then units, each letter free within its group; mockup validates and re-spells it).

From the [review doc](https://claude.ai/artifact/Ra7aRMxPNfH5sDYLVQXzaY), 2026-12-18:

9. Q1 Messages → kept on this device only (localStorage per workspace); no message history on the server.
10. Q2 Several messages → yes, as tabs.
11. Q3 Start positions → the setting supplies everything else; a message may set its start positions only before the first letter (message-key helper or turning the wheels). No turning mid-message; clearing every letter unlocks them.
12. Q4 Trying a setting → a Test panel in the configurator, which never creates a message.
13. Q5 Starting a message → a "New message" action on each saved setting opens Messages with it selected.
14. Q6 Default setting → no default flag for now; the last-used setting is preselected.
15. R2, Q7–Q12 Browser engine → on hold; the `CipherGateway` seam stays.
16. Q13 Caesar variants → Core's progressive variant only, for now, with a `Decode`; the design stays open to more variants. Replaced by [D-7](../architecture/decisions.md).
17. Q17 Plug-ins → one federated remote per cipher type, named by `GET /api/v2/ciphers`. The app is a demo of complex software design.
18. Q22 Routes → rename to `/api/v2/ciphers/{type}/…` now.
19. Q15 Spelling → rename `Ceasar` to `Caesar` in Core; done 2026-12-18.

Suggested answers in use until changed (the review doc lists them too):

20. Q14 Other classical ciphers → none named; the contracts don't assume one letter in, one letter out. Replaced by [D-8 and D-9](../architecture/decisions.md).
21. Q16 Caesar settings → `map` and `startingPosition`; a `variant` field arrives with the second variant. Replaced by [D-7](../architecture/decisions.md): a `step`.
22. Q18 Where plug-ins live → settled by Q17; `cipher-kit` and `shared-domain` are federation singletons.
23. Q19 Generic JSON Schema form → no; every type supplies its own components.
24. Q20 Unknown type → listed but disabled, "Not supported in this version".
25. Q21 `shared-domain` → only `CipherSettingBase`; type models move into their remotes.
26. Q23 Server keyed DI → yes, one keyed handler per type.

## Open questions

None blocking. Change any of answers 20–26 in the review doc before the phase that uses it starts.

## Sources

- [Enigma rotor details (Wikipedia)](https://en.wikipedia.org/wiki/Enigma_rotor_details): wirings, turnover letters, Greek wheels, thin reflectors
- [Crypto Museum: Enigma wiring](https://www.cryptomuseum.com/crypto/enigma/wiring.htm) · [how Enigma works](https://cryptomuseum.com/crypto/enigma/working.htm) · [Enigma I](https://cryptomuseum.com/crypto/enigma/i) · [M4](https://cryptomuseum.com/crypto/enigma/m4)
- [Enigma machine (Wikipedia)](https://wikipedia.com/wiki/ENIGMA): procedure, Steckerbrett, QWERTZ layout
- [Cipher Machines & Cryptology: Enigma technical details](https://ciphermachinesandcryptology.com/en/enigmatech.htm)
