# Caesar options and Vigenère: plan

Status: **partly built**, 2026-12-22. Phases 0, 1 and 2 are built; phase 3 is planned. The open steps are on the
[pending work](../architecture/pending.md) list, and the choices behind them are decisions
[D-7 and D-8](../architecture/decisions.md). The third new cipher, made of symbols, has
[a plan of its own](glyph-cipher-plan.md).

## What we want

Before this plan, Conundrum's Caesar couldn't do Caesar's own cipher. Its shift moved on by one before every letter, and
nothing turned that off. This plan adds the common ciphers that replace one letter at a time, in two parts:

1. **Caesar gets a `step`**: how far the shift moves before each letter. With 0 it stays put, which gives the classic
   Caesar, ROT13, Atbash, affine and keyword ciphers.
2. **A new type, `Vigenere`**, for the ciphers whose shift comes from a key word.

## Which cipher goes where

The rule (D-8): **if one position letter says where the machine is in a message, the cipher is a Caesar setting. If it
takes more than that, or uses another alphabet, it is another type.**

| Cipher | How it works | Where it goes |
| --- | --- | --- |
| Caesar | A fixed shift of 3 | Caesar: plain map, start D, step 0 |
| ROT13 | A fixed shift of 13 | Caesar: plain map, start N, step 0 |
| Atbash | The alphabet backwards | Caesar: reversed map, start A, step 0 |
| Affine | `a·x + b` | Caesar: one map for each `a`, step 0; the start gives `b` |
| Keyword, simple substitution | Any mixed alphabet | Caesar: that map, step 0 |
| Trithemius, progressive | The shift grows | Caesar: step 1, or any other step |
| Vigenère, Gronsfeld | The shift comes from a repeating word, or digits | `Vigenere` |
| Beaufort, Variant Beaufort | Key minus letter, or letter minus key | `Vigenere` |
| Autokey | A key word, then the message itself | `Vigenere` |
| Quagmire III, Porta | Mixed alphabets, or 13 paired ones | `Vigenere` |
| Rail fence, columnar transposition | Reorders the whole message | Not planned |
| Playfair, Hill, ADFGVX | Works on groups of letters | Not planned |

The last two rows don't fit a machine that turns each key into one letter as it is pressed, so they need a design of
their own.

## Phase 0: clear the way in Core

**Status: built** 2026-12-20. Phase 1 changes the same code, so these came first.

- `CaesarMachine.GetSettings()` keeps the identity fields (C-4).
- Caesar's presets moved from the server's `CaesarCatalogProvider` to `CaesarCatalog` in `Conundrum.Caesar` (D-2, C-13).
- The alphabet checks moved to `Alphabet` in `Conundrum.Crypto`, because `Vigenere` and `Glyph` need them too. What only
  Enigma's wheels need stayed behind, in the internal `Wirings`.

## Phase 1: Caesar `step`

**Status: built** 2026-12-20. The text below is the plan as it was written. One thing was added: the strip of letters
has a caption that says how to read it, because it shows the map before the shift.

### Core

- `CaesarMachineSetting.Step`, a whole number from 0 to 25 that **defaults to 1**. `CaesarMachine` moves its position by
  `Step` instead of by 1, in both directions. The letter maths doesn't change, and nothing branches on the kind of
  Caesar.
- `GetSettings()` gives the step back. Its round-trip test fails until the new field has a value there other than 1.
- `CaesarSettingValidator` refuses a step outside 0–25.
- The catalog gains the presets below, and a map for each affine multiplier.

| Preset | Map | Start | Step |
| --- | --- | --- | --- |
| **Classic Caesar** (first, so a new setting starts from it) | plain | D | 0 |
| ROT13 | plain | N | 0 |
| Atbash | reversed | A | 0 |
| Keyword (KRYPTOS) | `KRYPTOSABCDEFGHIJLMNQUVWXZ` | A | 0 |
| Identity, Trithemius, Reversed | as today | as today | 1 |

**Affine** has 12 multipliers that can be decoded: 1, 3, 5, 7, 9, 11, 15, 17, 19, 21, 23 and 25. Each is one map,
`a·x`, and the 26 starts give every `b`, so 12 maps hold all 312 keys. For example, `5x + 8` is the map for 5 with
start M.

### Server

- `step` on `CaesarSettingDto` (optional) and on the preset; `multipliers` on the catalog. These are new fields on
  released shapes, which S-17 allows.
- **A missing `step` means 1**, in a stored document and in a request. Every saved setting and every open message keeps
  its ciphertext. No migration is needed: the class map leaves the model's default when the element isn't there.
- The keys route doesn't change. Its state is still one position letter and a direction.

### Client (`cipherCaesar` only)

- The configurator gains a step control, a multiplier list, and a **Keyword** box that fills the map: the word's letters
  once each, then the rest of the alphabet. The box is an editing aid like **Random map** (D-7). The setting stores only
  the map, and Core checks it. U-4 gains a line that says so, because the rule's text doesn't allow it yet.
- The summary says the step, and no longer calls every setting progressive.
- "The alphabet moves on by one before every letter" follows the step.
- **`VERSION` in `workspace.service.ts` stays at 1.** Raising it would throw away everyone's open messages, and a message
  with no `step` still means what it meant. U-11 gains a line: an optional field whose absence keeps the old meaning
  doesn't raise the version. `REVIEW.md` and the "A model property" row in the root guide state the same rule, and change
  with it.

### Tests and docs

Vectors for `CaesarVectorTests`. They were computed outside the code base, with a script that first reproduced four of
the existing vectors:

| Map | Start | Step | Plaintext | Ciphertext |
| --- | --- | --- | --- | --- |
| plain | D | 0 | `ATTACKATDAWN` | `DWWDFNDWGDZQ` |
| plain | N | 0 | `ATTACKATDAWN` | `NGGNPXNGQNJA` |
| reversed | A | 0 | `ATTACKATDAWN` | `ZGGZXPZGWZDM` |
| KRYPTOS | A | 0 | `ATTACKATDAWN` | `KNNKYDKNPKVG` |
| multiplier 5 | M | 0 | `AFFINECIPHER` | `IHHWVCSWFRCP` |

- Every step with every start decodes its own output.
- A stored document and a request with no `step` both encrypt as they do today.
- Two tests expect today's default and change with it: `Catalog_Caesar_ListsThePresets` (Identity comes first) and "Save
  a Caesar setting" in `SettingsConfig.feature` ("Start A").
- The browser scenario "a Caesar encrypt, then decrypt", already on the pending list, is written here.
- Section 5 of the [user guide](user-guide.md) is rewritten around the classic shift, with the moving one second.

## Phase 2: the `Vigenere` type

**Status: built** 2026-12-22. The text below is the plan as it was written. Where the build differs:

- The queue of key letters is called the **upcoming key** (`UpcomingKey`, `upcomingKey`), because the client already has a
  `KeyQueue` for key presses. The server carries on mid-message by building a machine whose key is the upcoming one.
- Choosing a variant that can't use the current key, such as a Gronsfeld after `LEMON`, fills in that variant's example
  key.
- No page, host code or shared library changed. The only controller edit is to its comments, which no longer name a type.

### How it works

Each letter of the key is a shift: A is 0, B is 1, up to Z, which is 25. The key `LEMON` shifts the message by 11, 4, 12,
14 and 13, and then starts again:

| Message | A | T | T | A | C | K | A | T | D | A | W | N |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Key** | L | E | M | O | N | L | E | M | O | N | L | E |
| **Result** | L | X | F | O | P | V | E | F | R | N | H | R |

The four As become L, O, E and N, which hides them from anyone counting letters.

### Core: `Conundrum.Vigenere`

- **A variant is a catalog entry**, as an Enigma model is (C-6). It names a letter rule and a key rule, and the machine
  has no code for any one variant.

  | Variant | Letter rule (encrypting) | Key rule | Key | Same both ways |
  | --- | --- | --- | --- | --- |
  | Vigenère | letter + key | repeat | A–Z | no |
  | Gronsfeld | letter + key | repeat | 0–9 | no |
  | Beaufort | key − letter | repeat | A–Z | yes |
  | Variant Beaufort | letter − key | repeat | A–Z | no |
  | Autokey | letter + key | continue with the message | A–Z | no |

- **The two rules are parts behind interfaces** (C-7), chosen by enum through stateless singletons (C-13).
- **The state is the queue of key letters still to use.** Each letter takes the first one. The repeat rule puts it back at
  the end; the Autokey rule adds the plaintext letter instead. One state shape serves every variant.
- `VigenereMachineSetting` holds `Variant`, `Key` and `BypassCharacters`. Its `MachineType` is `"Vigenere"`, with no
  accent, and is permanent (X-8). Bypass characters don't use up a key letter.
- **A key has 1 to 40 characters.** Undo keeps the state of up to 2,000 letters, and each one holds the whole queue.
- `GetPositions()` returns one entry, the next key letter. The server reads the whole queue from a property of
  `VigenereMachine`, as it reads Caesar's `Position`, so `ICipherMachine` gains nothing.
- The validator checks the variant, the key's length, the key's characters and the bypass characters.

### Server and client

- `Ciphers/Vigenere/`, `AddVigenere()` and a class map, as the [server guide](../../conundrum-ui-angular.Server/CLAUDE.md)
  lists under "A new cipher type". The type is registered as not reciprocal.
- A `cipherVigenere` remote in `apps/cipher-vigenere` on port **50750**, as the
  [client guide](../../conundrum-ui-angular.client/CLAUDE.md) lists.
- The configurator has a variant list and a key box. The machine view shows the key with the next letter marked. It
  hides the **Encrypt / Decrypt** switch when the catalog says the variant is the same both ways. The Test panel on the
  Settings page goes by the type, so it still shows the switch, which then makes no difference.
- No page, controller or shared library changes. If one has to, the seam is wrong, and that is worth knowing.

### Vectors

The Vigenère, Beaufort and Autokey rows are the usual published examples. The other two came from the same script as the
Caesar vectors, so the tests also have the worked examples from the American Cryptogram Association's sheets for those two
ciphers, which the same script reproduces:

- Gronsfeld, key `9321492`: `THISONEUSESTENOFTHETWENTYSIXVIGENEREALPHABETS` becomes
  `CKKTSWGDVGTXNPXIVIICYNQVZWRZELIFRNTNDNQLJDNWU`.
- Variant Beaufort, key `APPLE`: `CEQUALSPMINUSK` becomes `CPBJWLDABENFDZ`.

| Variant | Key | Plaintext | Ciphertext |
| --- | --- | --- | --- |
| Vigenère | `LEMON` | `ATTACKATDAWN` | `LXFOPVEFRNHR` |
| Gronsfeld | `31415` | `ATTACKATDAWN` | `DUXBHNBXEFZO` |
| Beaufort | `FORTIFICATION` | `DEFENDTHEEASTWALLOFTHECASTLE` | `CKMPVCPVWPIWUJOGIUAPVWRIWUUK` |
| Variant Beaufort | `LEMON` | `ATTACKATDAWN` | `PPHMPZWHPNLJ` |
| Autokey | `QUEENLY` | `ATTACKATDAWN` | `QNXEPVYTWTWP` |

## Phase 3: Kryptos and Porta

**Status: built** 2026-12-23. The text below is the plan as it was written. How it was built:

- **Both are catalog entries**, `Porta` and `QuagmireIII`, after the five of phase 2. The machine still has no code for
  any one variant.
- **Porta is one new letter rule**, `SwapHalves`: 13 alphabets, each shared by two key letters. It is reciprocal, so the
  catalog says so and the machine view has no direction switch.
- **A variant says whether it has a mixed alphabet**, by having an example one. Only a setting of such a variant has an
  `alphabet`, and the validator refuses one anywhere else, so nothing is saved that the machine would ignore. A setting
  saved in phase 2 has none and means what it did.
- **The key sits under the first letter of the alphabet.** The American Cryptogram Association lets it sit under any
  letter of the plaintext alphabet. Kryptos and the association's own example both use the first.
- **The form shows Alphabet and Keyword only for a variant that has an alphabet.** The keyword helper moved from the
  Caesar remote to `cipher-kit`, now that two ciphers use it.
- **Vectors:** the association's worked examples for both ciphers, a second Porta from Practical Cryptography, and the
  whole first panel of Kryptos.
- No page, host code or controller changed.

- **Quagmire III** is a Vigenère on a mixed alphabet, so the setting gains an optional `alphabet`. It brings a real
  message: the first panel of the Kryptos sculpture (K1), with the alphabet `KRYPTOS…` and the key `PALIMPSEST`.
  `EMUFPHZLRFAXYUSDJKZLDKRNSHGNFIVJ` decrypts to `BETWEENSUBTLESHADINGANDTHEABSENC`, and carries on from there.
- **Porta** is a new letter rule and a catalog entry. It needs vectors from a published source first.

## Order

Core merges before the app each time. Phase 0, then 1, then 2, then 3. The [glyph plan](glyph-cipher-plan.md) also needs
phase 0, and nothing else here, so it can go before or after phase 3.

## Risks

| Risk | What we do about it |
| --- | --- |
| A saved setting changes its ciphertext | The default step is 1, with a test for a stored document and a request that have none |
| A caller saves over a setting without sending its `step`, which puts it back to 1 | The app always sends it. The API's documentation says what a missing one means |
| The keyword box grows into cipher logic in the browser | It only fills a form field; Core validates the map. Anything that encrypts stays on the server (U-4) |
| Too many preset buttons | The affine maps are a list of multipliers, not 12 buttons |
