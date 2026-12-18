# Enigma UI: plan

Status: draft, 2026-12-03. Mockup: [`enigma-ui-mockup.html`](enigma-ui-mockup.html). Open it in a
browser. Tick **Component map** in the header to see which planned component each region becomes.
User guide for the planned UI (mock): [user-guide.md](user-guide.md).

## Decisions so far

| Topic | Decision |
| --- | --- |
| Visual style | Modern and flat, dark theme, driven by CSS custom properties (no UI library) |
| Machine models | Enigma I (with UKW-D and Uhr), M3, M4, Enigma D, K, Swiss-K, Railway (physical and Bletchley wirings), Zählwerk G31/A28, G-312, G-260, Enigma T. Wirings, stepping rules and test vectors: [enigma-models-reference.md](enigma-models-reference.md) |
| Engine accuracy | Make `Conundrum.Core` historically accurate. Existing stored settings may change ciphertext; rotor storage order switches to left→right with a document migration |
| Page structure | Keep the two remotes. **settings-config** becomes the interactive configurator; **encrypt-decrypt** becomes the machine you type on |
| State | Elf. Each encrypt tab is a **channel** with its own key snapshot, positions, tape and undo. Each browser tab owns a persisted **workspace**; duplicated tabs fork. Saved-setting edits raise a re-key notice. Design: [enigma-ui-state.md](enigma-ui-state.md) |
| Message-key procedure | A guided Sending/Receiving helper on the encrypt page (Grundstellung → indicator → set rotors) |
| Phones | Supported: single column, smaller keys and wheels, scrolling tab strip |
| Architecture | Overview of the parts and patterns: [../architecture/overview.html](../architecture/overview.html). SOLID, factories, data models and keyed-DI strategies: [../architecture/api.html](../architecture/api.html). State and components: [../architecture/ux.html](../architecture/ux.html) |

The mockup (v2) demonstrates all of these. Its demo engine passes every tier A/B vector in the reference, including the Uhr, UKW-D, G-312 and Tirpitz messages.

## What the real machine does (UI requirements)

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

## Where we are today (gaps)

- **Core** (`Conundrum.Enyigma`):
  - There is no double-step, and rotors carry when they *land on* a notch instead of when they leave it.
  - Ring setting is validated but ignored.
  - The rotor offset is applied only on entry.
  - There is no model concept, rotor catalog, Greek wheel or thin reflector.
  - `rotors[0]` is the *fast* (rightmost) rotor.
- **Server**:
  - `/api/encrypt` builds a fresh machine for each request and returns the final positions only. There is no per-keystroke result, no signal trace, and no way to send an unsaved setting inline.
  - The `ThreeRotor` preset uses notches that are not historical (Q/D/F).
- **Client**:
  - settings-config only edits name, summary, start positions and plugboard text. Rotors are always I-II-III with reflector B.
  - There are no design tokens; styles are inline with hard-coded colours.

## Plan by layer

### Phase 1: Core accuracy (separate `Conundrum.Core` repo)

1. Add an `EnigmaCatalog` holding rotors I–VIII with wiring and turnover letters, Greek wheels β/γ, and reflectors A/B/C/B-thin/C-thin. Add models `EnigmaI | M3 | M4` with the rotors and reflectors each model allows.
2. Rewrite stepping:
   - pawl semantics with turnover on *leaving* the notch
   - double-step
   - only the three right-most rotors step
3. Apply the ring setting and position on both entry *and* exit of each rotor.
4. Add `EncodeStep EncodeTraced(char)`, which returns `Input`, `Output`, the positions after the key, and the contact letter at each stage. This feeds the signal-path panel.
5. Validator: rotor count must fit the model (3, or 3+Greek for M4). Rotors must be unique and allowed for the model, and the reflector must fit the model. At most 13 pairs.
6. Tests: the vectors above. **This is a breaking change**: stored settings will produce different ciphertext. Fix the server presets, and update `EnigmaMachineTests` and the server `ControllerTests` expectations.

### Phase 2: Server API

**Status: built.** The endpoints are versioned as `GET /api/v2/enigma/catalog` and `POST /api/v2/enigma/keys` (see the additions below); settings carry `model`, `uhr`, `revision` and the reflector's position, ring and UKW-D pairs. Details: the server [README](../../conundrum-ui-angular.Server/README.md).

| Endpoint | Purpose |
| --- | --- |
| `GET /api/enigma/catalog` | Models, rotors (name, wiring, turnover letters, allowed models), Greek wheels and reflectors. The client builds its rotor box and validation from this, so wirings are never hard-coded in TypeScript. |
| `POST /api/enigma/keys` | **Stateless** key press. Request: `{ cipherSettingId? \| setting?, positions: "ADU" (left→right, plus Greek), input: "HEL" }`. Response: `{ steps: [{ input, output, positions, path: "…" }], positions }`. The client holds the positions; the server holds no session. |
| `POST /api/encrypt` | Unchanged for Paste mode. Optionally accept an inline `setting` too. |

- **DTO additions**: `model` (`"EnigmaI" | "M3" | "M4"`) and `greekWheel?: RotorSettingDto`, or treat the Greek wheel as a 4th rotor whose stepping the model disables. Existing documents with no `model` default to `EnigmaI`.
- **Latency**: the client queues key presses and sends whatever is pending in one batch, one request in flight at a time. On localhost a key press takes a few ms; on Azure expect ~50–150 ms, which is fine for a lamp. Cipher logic never leaves Core (golden rule).

### Phase 3: Client foundations

- **Design tokens**: `:root` custom properties (colours, radius, fonts) in the host `styles.css`. Remotes use `var(--token, fallback)` so they still look right when served on their own. The palette is the one in the mockup.
- **New Nx library `libs/enigma-ui`**: presentational, standalone, OnPush components using signal inputs and outputs.
  - `RotorWheelComponent`: a thumbwheel with `role="spinbutton"`; responds to scroll, drag, ↑/↓, letter jump, and the ▲/▼ buttons.
  - `PlugboardComponent`: QWERTZ sockets with SVG cables. Drag or click two sockets to connect, click a plugged socket to unplug, hover to highlight a cable. Emits `string[]` pairs.
  - `LampboardComponent` and `KeyboardComponent`: QWERTZ, pointer and physical-keyboard input, lamp lit while the key is held.
  - `SignalPathComponent`: draws the stage trace returned by the API.
  - `RotorSlotComponent` and `KeySheetPipe`.
- **shared-domain**:
  - `EnigmaModel` type, catalog types, and `KeysRequest`/`KeysResponse`.
  - `CipherApiService.catalog()` and `.keys()`.
  - A cached `EnigmaCatalogRepository` (Elf).
- **Rotor order**: decide where left→right display order is converted (see the open questions). Whatever we choose, the conversion lives in one shared-domain helper.

### Phase 4: settings-config remote (the configurator)

**Sections** (see the mockup):
- **Model** cards.
- **Wheels**:
  - a rotor box and slots (`@angular/cdk/drag-drop`, or click a slot then click a rotor)
  - reflector and Greek-wheel pickers
  - per-slot Ring and Start wheels
  - an A–Z / 01–26 display toggle
- **Plugboard**: Random 10 and Clear buttons, plus a counter.
- **Side panel**:
  - setting form with a live key-sheet summary
  - Saved settings list with Use / Edit / Delete

**Keep the E2E and spec contract**: the heading "Cipher Settings Config"; the labels "Name", "Summary", "Starting positions" and "Plugboard pairs" (the text inputs stay and sync both ways with the wheels and the plugboard); "Save setting" / "Save changes" / "Cancel"; `.ok` showing `Saved “…”.`; and the `Saved settings` fieldset/legend with a "Delete" button on each item.

### Phase 5: encrypt-decrypt remote (the machine)

- **Toolbar**: cipher-setting `<select>` (the "preset" option stays) · **Keyboard / Paste message** mode toggle · **Reset to start**.
- **Machine**:
  - reflector badge and rotor windows (large wheels, which can be turned by hand mid-message)
  - an event line ("Turnover…", "Double step!")
  - lampboard, keyboard, and a read-only plugboard strip that links to Settings Config
- **Tape**: input and output in 5-letter groups, plus Undo (Backspace), Copy output and Clear. Undo pops a client-side history of positions; this is state, not cipher logic.
- **Signal path**: forward path in amber, return path in cyan, plus chips for each stage.
- **Paste mode**: keeps today's `Message` textarea, `Encode` button and `.result pre`, so the existing spec and E2E still pass.

### Phase 6: tests and accessibility

- **Vitest**:
  - wheel keyboard handling and aria values
  - plugboard rules (no letter reused, max 13, unplug)
  - key queue and batching against `HttpTestingController`
  - update the existing entry specs
- **E2E**:
  - update `SettingsConfigPage`; add plugboard-click and wheel steps
  - add an encrypt feature that types the 1941 message and checks the decrypt
  - fix the UI suite's sign-in (BrowserHooks currently has no `X-Test-User` or MSAL state)
- **Accessibility**:
  - wheels are spinbuttons
  - the "Plugboard pairs" text field is the keyboard alternative to dragging cables
  - the tape is an `aria-live` region
  - honour `prefers-reduced-motion`

## Additions from the v2 mockup (feed into the phases above)

- **Phase 1 (Core):** variation points become strategies (`IEntryWheel` A–Z / QWERTZ / Tirpitz; `IStepper` lever / cog-wheel; `IReflector` fixed / settable / rewirable UKW-D / stepping; `IPlugboard` null / reciprocal / Uhr). Enigma D's body-mounted notch is a rotor-definition flag. The catalog carries every model's wiring, turnovers and allowed parts. Use the reference's tier A/B vectors as the Core test suite.
- **Phase 2 (API):** `POST /api/v2/enigma/keys` is stateless and takes the key snapshot inline; settings gain `revision` (409 on stale PUT); `GET /api/v2/enigma/catalog` includes the Uhr table and the UKW-D letter mapping so the client never hard-codes them.
- **Phase 4 (settings-config):** grouped model picker with capability facts; the reflector slot adapts (fixed list, settable with ring/position wheels, or UKW-D with its own 24-socket board in GAF labels); the plugboard card gains an Uhr toggle with a 00–39 dial and numbered 1a/1b plugs; "Open channel" and "Open channel from draft".
- **Phase 5 (encrypt-decrypt):** channel tab strip (+ New, Duplicate, Pop out, Close with undo), stale-key banner, message-key helper, Zählwerk counter for G models, settable-UKW window where the model has one, tape marks for resets and procedure steps.
- **Phase 6:** workspace init tests (reload / fork / adopt), BroadcastChannel sync, phone viewport E2E.

## Resolved questions

1. Rotor order → left→right in storage, with a migration.
2. Existing settings may change ciphertext.
3. Extra models and attachments → all in scope (see the decisions table).
4. Message-key helper → yes, built into the encrypt page.
5. Phones → yes.

6. Swiss-K → the unmodified Air Force machine; the Army stepping change stays out until a primary source settles it.
7. Railway → physical K438 wiring is the default model; the Bletchley reconstruction is a separate model.
8. Uhr → the position is entered and shown as both the number and the 4-letter code (two bigrams, tens then units, each letter free within its group; mockup validates and re-spells it).

## Open questions

None at present.

## Sources

- [Enigma rotor details (Wikipedia)](https://en.wikipedia.org/wiki/Enigma_rotor_details): wirings, turnover letters, Greek wheels, thin reflectors
- [Crypto Museum: Enigma wiring](https://www.cryptomuseum.com/crypto/enigma/wiring.htm) · [how Enigma works](https://cryptomuseum.com/crypto/enigma/working.htm) · [Enigma I](https://cryptomuseum.com/crypto/enigma/i) · [M4](https://cryptomuseum.com/crypto/enigma/m4)
- [Enigma machine (Wikipedia)](https://wikipedia.com/wiki/ENIGMA): procedure, Steckerbrett, QWERTZ layout
- [Cipher Machines & Cryptology: Enigma technical details](https://ciphermachinesandcryptology.com/en/enigmatech.htm)
