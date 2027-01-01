# Architecture decisions

One dated entry per decision that shapes the architecture rules. The rules
themselves are in the `CLAUDE.md` guides (root, Core, Server, Client), and a
rule that comes from a decision cites its id (`D-n`).

- Add new entries at the end and never renumber.
- To reverse a decision, add an entry that names the one it replaces.
- What a decision leaves to do is tracked, with the rest of the open work, in
  [pending work](pending.md).
- Earlier decisions about the UI and the ciphers are in the
  [UI plan's resolved questions](../ui/enigma-ui-plan.md#resolved-questions).

Entries D-1 to D-6 settle the open decisions of the
[architecture review](https://claude.ai/artifact/VD2VercL79vvwqEr2S8YJE) of
2026-12-19.

## D-1 New API routes go under `api/v2/` (2026-12-19)

`api/encrypt` and `api/ciphersettings` are the first, unversioned version and
get no new actions. A released route keeps its path and its existing fields.

- **Why:** unversioned and `api/v2/` routes already coexist, and nothing said
  where a new one goes.
- **Rule:** S-17.
- **Still to do:** a frozen OpenAPI snapshot per version, so a released shape
  can't change silently.

## D-2 Core owns every cipher type's reference data (2026-12-19)

Wirings, alphabets and presets are catalog data in the type's Core project.
The server and client read them and never define their own.

- **Why:** the Enigma catalog was in Core, but Caesar's presets were hard-coded
  in the server's `CaesarCatalogProvider`, so the two types followed different
  rules.
- **Rules:** X-2, C-13.
- **Done 2026-12-20:** Caesar's presets are in `CaesarCatalog`, in
  `Conundrum.Caesar`.

## D-3 `api/encrypt` stays, and delegates (2026-12-19)

The route is kept for existing callers. Its controller should hold no machine
logic: it hands the work to the Enigma keys handler.

- **Why:** `EncryptController` picks the preset, builds the machine, runs the
  loop and records last use, which is the job `CipherKeysHandler` does for
  `api/v2`.
- **Rules:** S-1, S-3.
- **Still to do:** the delegation. Until then the controller is a documented
  exception in the Server guide.

## D-4 `Conundrum.Core/` stays an untracked nested repository (2026-12-19)

It is never added to the app repository. It becomes a git submodule when CI
needs a pinned Core commit instead of the `CORE_REF` variable.

- **Why not `.gitignore`:** the review first recommended ignoring the folder.
  Ignore files also hide it from workspace search (ripgrep, VS Code), and
  working across both repositories from one workspace is the normal case.
- **Rule:** the root guide's key facts.

## D-5 The architecture reviewer advises before it gates (2026-12-19)

The reviewer agent's verdict is advisory until it passes its calibration set:
it reports the known gaps in the guides' "Documented exceptions" and stays
silent on the accepted ones. After that it becomes a required check on pull
requests to `main`.

- **Why:** a reviewer that misses real drift or flags designed behaviour
  costs more than it saves.
- **Still to do:** the calibration. The agent is
  `.claude/agents/architecture-reviewer.md`, and it shares `REVIEW.md` with
  the built-in code review.

## D-6 Decisions are logged in this file (2026-12-19)

- **Why:** the UI plan's resolved-questions list was the decision log, and
  the plan closes with its last phase.

## D-7 Caesar varies by a `step`, not a `variant` (2026-12-20)

A Caesar setting says how far its shift moves before each letter: 0 for the
classic cipher, 1 for the progressive one. A setting with no `step` means 1. A
new setting starts as the classic shift of 3. The form's keyword box builds its
alphabet in the browser.

- **Why a number:** it covers both kinds and every step between, and the
  machine needs no branch on a name (X-3).
- **Why the keyword box is allowed** (X-2, U-4): it fills a form field, as
  **Random map** does. The setting stores the finished map, and Core validates
  it.
- **Replaces** answers 16 and 21 of the UI plan's resolved questions
  (progressive only, and a `variant` field).
- **Done** on the same day. See the
  [Caesar and Vigenère plan](../ui/caesar-and-vigenere-plan.md).

## D-8 A cipher that needs more than a position letter is its own type (2026-12-20)

If one position letter says where the machine is in a message, the cipher is a
Caesar setting. If it takes more, or uses another alphabet, it is a new type.
So Vigenère and its relatives are one new type, `Vigenere`.

- **Why:** a type owns the shape of its state, and the pages never look inside
  it (U-3). One type with two state shapes would need a check in every part.
- **Replaces** answer 20 of the UI plan's resolved questions (no other
  classical ciphers named).
- **Done** 2026-12-22: five variants, each an entry in Core's `VigenereCatalog`.
  The state is the key letters still to come. Two more came on 2026-12-23:
  Porta, which is a new letter rule, and Quagmire III, which counts along an
  alphabet of its own in the setting. See the
  [Caesar and Vigenère plan](../ui/caesar-and-vigenere-plan.md).

## D-9 Glyphs are Unicode characters in fonts we ship (2026-12-20)

The `Glyph` type gives each letter one symbol from a catalog of Unicode
characters, drawn in openly licensed fonts that ship with the app. It is a
single replacement, not a layer over other ciphers.

- **Why real characters:** a letter drawn in a symbol font is still that
  letter, so copying the output would give away the plaintext.
- **Why our own fonts:** the fonts on a device differ, and only some browsers
  can list them. Uploaded ones bring storage, licensing and security work.
- **Still to do:** all of it. See the
  [glyph cipher plan](../ui/glyph-cipher-plan.md).

## D-10 A short form for each cipher, with the rest in sections (2026-12-22)

Each cipher's form shows only what its simplest use needs. Everything else
sits in sections that are closed on a new setting. The Settings page owns what
every type shares: the type picker, the name, the summary and the bypass
characters. A new user lands on Caesar, the simplest type.

- **Why:** a UX review found that a newcomer met Enigma's 60 controls first,
  with nothing to say what any of them did.
- **Why sections and not a second "advanced" page:** a closed section says
  what is inside it, so a ready-made cipher can't change a value out of sight.
- **Why one shared component:** the three forms then behave alike, and it
  isn't part of the plug-in contract (U-17).
- **Still to do:** see the
  [simpler forms plan](../ui/simple-forms-plan.md).

## D-11 What the app says about a cipher is reference data (2026-12-22)

The sentence and the paragraph that describe each cipher live in its Core
catalog, as its wirings and presets do (D-2, C-13). The type list carries the
sentence, and the type's catalog carries the paragraph.

- **Why Core:** the text is facts about the cipher, and one home keeps the
  API, the app and any later client saying the same thing.
- **What it costs:** a wording change is a Core pull request.
- **Why the type list too:** the picker shows every type before any cipher's
  code has loaded.
