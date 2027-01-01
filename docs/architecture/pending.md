# Pending work

Everything the documentation marks **partly** or **planned**, and every known gap in the code, in one list. Each item was
checked against the code on 2026-12-19.

- An item names the rule (`X-n`, `C-n`, `S-n`, `U-n`) or decision (`D-n`) it comes from. The rules are in the `CLAUDE.md`
  guides (root, Core, Server, Client); the decisions are in [decisions.md](decisions.md).
- When an item is done, delete it here, and update the badge on the page that describes it and the exception in the guide
  that excuses it.
- Within a section, the items nearer the top are smaller or unblock others.

## Core (`Conundrum.Core` repository)

- [ ] **One contract test that every `ICipherMachine` passes**: the settings round trip with identity fields, `Reset()`,
  and bypass characters. Today each cipher has its own tests for these.
- [ ] **`PlugBoard.Add` stops being public** (C-15), so a plugboard can't change after its machine is built.
- [ ] **A machine factory is the only code that builds a machine**, and the machine constructors become `internal`. Today
  `EnigmaMachine` has two public constructors, the server builds machines with `new` in five places (the three keys
  handlers, `EncryptController` and `EnigmaMachineFactory`), and `Steppers.For` picks the stepper with a `switch`. Design: [API design](api.html#factory).
- [ ] **`ICipherMachine` is split** into pressing keys, and reporting settings and positions. Today a caller that only
  types also gets `GetSettings()`, `GetPositions()` and a settable bypass list.
- [ ] Tidying: the `using` lines that implicit usings already cover, in `CaesarMachine.cs`, `ICipherMachine.cs`,
  `ICipherSetting.cs` and `IContainerCollection.cs`; and `Tests/Conundrum.Enigma.Test.Unit/scenarios.json`, which no test
  reads.
- [ ] Later: an Application project that owns the ports, and `Conundrum.Model` renamed `Conundrum.Domain`.

## Server

- [ ] **API end-to-end scenarios for the `/api/v2/ciphers` routes.** `Tests/E2E/Conundrum.E2E.Api` covers saved settings
  only: the type list, the catalogs and `keys` have no scenario of their own.
- [ ] **`api/encrypt` hands its work to the Enigma keys handler** (D-3; S-1, S-3). `EncryptController` still picks the
  preset, builds the machine, runs the loop and records the last use.
- [ ] **`EnigmaKeysHandler` stops turning position letters into indexes itself** (X-2). That is engine knowledge.
- [ ] **`UserProvisioner` forgets users it has provisioned** (S-16). It keeps a dictionary entry for each one until the
  process restarts.
- [ ] **Starter settings as catalog data** (X-3, C-13). `EnigmaMachineFactory.CreateSetting` grows a `switch` arm for
  each preset, and `CaesarStarterSettings` and `VigenereStarterSettings` choose the bypass characters, and the second its
  name, in the server. Each client plug-in's `newSetting` writes the same choices again. One entry per starter in each
  type's Core catalog would serve both.
- [ ] **A frozen OpenAPI snapshot for each API version** (D-1, S-17), so a released shape can't change without the build
  failing.
- [ ] **Architecture tests** (ArchUnitNET) for S-5, S-6 and X-4, and one contract test that every repository
  implementation passes.
- [ ] **Application Insights 3.** The server is on `Microsoft.ApplicationInsights.AspNetCore` 2.23.
- [ ] Later: use cases move out of the controllers into an Application layer; a separate Mongo project with document
  classes of their own and a `schemaVersion`. Today one old shape is upgraded as it's read (an Enigma setting with no
  `model`), by `EnigmaSettingUpgrader`.

## Client

- [ ] **The server's limit of 500 keys is stated by the gateway** (U-30). `MAX_KEYS` in `cipher-runner.ts` doesn't name
  `CipherKeysRequest.MaxInput`, and it sits above the `CipherGateway` seam.
- [ ] **The plugboard's cable colours become tokens** (U-14). `plugboard.component.ts` in `apps/cipher-enigma` holds them
  as literals.
- [ ] **Angular lint for the host's `src/`.** It is linted with the root config only, which has no Angular or template
  rules.
- [ ] **Lint restrictions** for U-8, U-9, U-11, U-16 and U-28, which are checked by review today.
- [ ] **End-to-end scenarios** still on the UI plan's list: the 1941 message with its message key, a phone-sized
  screen, and plugging cables by clicking.
- [ ] **Accessibility checks.** The parts are built (spin-button wheels, a tape that is read out, a text field beside the
  cables, reduced motion). Nothing checks them automatically, and there is no keyboard-only scenario.
- [ ] **"This feature is currently unavailable" is announced** (U-19). `RemoteUnavailableComponent` in `app.routes.ts`
  has no `role="alert"`.
- [ ] Known limit, not scheduled: rotors can't be dragged on a touch screen. Clicking a slot and then a rotor works.

## Tests

Measured on 2026-12-19 by running every suite with coverage switched on. All of them passed.

| Layer | Tests | Lines | Branches |
| --- | --- | --- | --- |
| Core | 221 unit, 12 integration | 93% | 78% |
| Server | 108 unit, 44 integration | 95% | 84% |
| Client | 201 in 22 spec files | 94% | 90% |
| End to end | 8 API scenarios, 16 browser scenarios | not measured | not measured |

The items in the sections above that are tests (the `/api/v2` scenarios, the browser
scenarios, the accessibility checks) aren't repeated here.

- [ ] **The client's coverage is measured.** No coverage package is installed, so the figures above came from a one-off
  run. `@vitest/coverage-v8` becomes a dev dependency and the CI job runs with `--coverage`.
- [ ] **CI reads the coverage it collects.** The server jobs upload a Cobertura file that nothing opens. A pull request
  shows one summary, and each layer gets a floor once these figures are agreed as the baseline.
- [ ] **Core: the refusals are tested.** Almost every missed branch is a rejection that no test triggers: twelve of
  `EnigmaSettingValidator`'s messages (a missing rotor, notches that don't match the wheel, a reflector position out of
  range), and the argument checks in `Rotor`, `Reflector`, `PlugBoard`, `UhrPlugboard`, `UkwD` and `PlugBoardSetting`.
- [ ] **Server: a database that comes back.** `CipherSettingsInitializer` runs once. If the database was unreachable at
  start-up, the indexes and the preset templates aren't created until the next restart, and nothing says so after the
  first log line. Until then every API call answers 500, `api/encrypt` with a preset included, because signing a user
  in to the API writes their record first. A user first seen after such a start, while the templates are missing, is
  recorded with no presets and never gets them. To decide: retry the initializer, and answer 503 for a store that is
  down.
- [ ] **Server: the edges of the Mongo repositories.** An update with no revision for a setting that is gone, deleting
  the templates, an empty batch, and two first requests that both try to insert the same user.
- [ ] **Server: a token with no object id**, and the e-mail claim that `HttpContextCurrentUser` falls back to.
- [ ] **Client: dragging.** A cable on the plugboard, a rotor into a slot and a wheel are each tested through their
  buttons and keys only. The pointer paths belong in the browser suite.
- [ ] **API end to end beyond the happy path.** All eight scenarios are for `/api/ciphersettings`. None calls
  `/api/encrypt`, calls without signing in, saves over a newer revision (409) or signs in as a second user.
- [ ] **Browser suite: what goes wrong and what spans tabs.** No scenario for an API error, a page whose remote is down
  (U-21, unit-tested only), the re-key notice after a setting is edited, undo, clear and reset, pop out, or a second tab. It runs in Chromium at desktop size only.

## Simpler forms and teaching text

Built (D-10, D-11); the [plan](../ui/simple-forms-plan.md) is the record. Left over:

- [ ] **Six proposals from this work and its review of 2026-12-22, to decide:**
  - C-13 could name the About text beside wirings, alphabets and presets, so that D-11 has a rule to cite;
  - a client rule for D-10: a configurator shows the few controls most settings need and puts the rest in
    `cipher-section`, and a closed section reads its values back;
  - U-12 could say what a `cipher-kit` building block may inject: a configuration token that `provideCipherKit`
    supplies (today `DOCS_URL`), and nothing else;
  - U-17 or U-3, and the comment on the plug-in contract, could say that the page owns `name`, `summary` and
    `bypassCharacters`, and that a configurator's values for them are ignored after `newSetting`;
  - a client rule that an address outside the app is one named constant in the host, passed down through
    `provideCipherKit`, with none in a remote or a library;
  - S-17 could say that the order of `GET api/v2/ciphers` is part of the contract: simplest first (D-10).
- [ ] **A name to settle before this merges** (S-17). `description` is the one sentence on the type list, and the
  paragraph inside a catalog's `about`, where the sentence is called `summary`. Once released, neither can be renamed.
- [ ] Someone who signed in before the Caesar and Vigenère starter settings existed doesn't get them. Accepted for now:
  they can make one from the form's defaults.

## New ciphers

Planned. Caesar's `step` and the `Vigenere` type are done. The plans have the detail: [Caesar and Vigenère](../ui/caesar-and-vigenere-plan.md) and
[glyphs](../ui/glyph-cipher-plan.md).

- [ ] **A plug-in can supply its symbols, their font and their spoken names** (U-17, U-29). Glyphs need it.
- [ ] **The `Glyph` type** (D-9): one symbol for each letter, in fonts that ship with the app.

## Guides, reviews and these pages

- [ ] **The architecture reviewer's calibration** (D-5): it must report the known gaps and stay silent on the accepted
  exceptions before its verdict becomes a required check.
- [ ] **Three proposals from the reviewer's first run, to decide:** a rule that a page which waits on
  `WorkspaceService` shows its failure and a retry; an addition to U-28 that specs outside the library don't write
  `conundrum.ws.*` keys; and the line in `.claude/agents/architecture-reviewer.md` that still mentions `master`.
- [ ] **Five proposals from the review of 2026-12-19, to decide:**
  - a server rule that an unreachable store doesn't stop the site, and that its error bodies name no host or
    credential (X-9 can be read the other way);
  - an addition to U-5 that only an app's `app.config.ts` imports the federation runtime's loader, and everything
    else injects `REMOTE_MODULE_LOADER`;
  - a client rule that a style a remote shares with a `cipher-kit` component is an exported constant of the library
    (`KEY_BOARD_STYLES` is the first);
  - whether X-4's "the words Enigma or Caesar" covers READMEs and comments in a shared library, or only code;
  - a line in `REVIEW.md` on how this list relates to the guides' documented exceptions. Two items here are in no
    guide: the missing `/api/v2` scenarios, and the `switch` in `Steppers.For`, which C-13 describes as the pattern.
- [ ] **Five proposals from the reviews of 2026-12-20, to decide:**
  - a line in U-17 that an optional plug-in member needs no change in the existing remotes, but needs made-up plug-ins in
    the specs with it and without it. The glyph plan needs it first;
  - C-13 asks every catalog record for a string-constant id, and should ask only for one that a setting stores. Caesar's
    presets and Enigma's wheels have none;
  - C-14 says "the catalog", and the server now reads two;
  - U-11's exception for an optional field should also ask that code from before the field passes it through unchanged,
    for a browser tab still running the old version. Caesar's `step` does;
  - X-2 bans cipher maths in any TypeScript file, and should point to what U-4 allows a configurator.
- [ ] **Five proposals from the review of 2026-12-22, to decide:**
  - X-4's violation names only Enigma and Caesar. It could say "the name of any cipher type, in code or in comments",
    which settles the question from 2026-12-19, and X-8's list of stored strings could gain `"Vigenere"`;
  - whether a setting needs a direction should come from its plug-in, not only from the type's `reciprocal`. A Beaufort
    or a Porta is reciprocal but its type isn't, so the Settings Test panel shows a direction switch that changes
    nothing;
  - a Core rule like C-6 and C-7 for Vigenère: a variant is a `VigenereCatalog` entry naming a letter rule, a key
    rule, and whether it counts along the setting's own alphabet. `VigenereMachine` and the validator read those and
    never a variant id, and a new way to change a letter or continue the key is a new rule class. Since Quagmire III
    the machine and the validator branch on the catalog's `MixedAlphabet`, which is worked out from the example
    alphabet: the rule should say whether a second such flag is allowed where a rule class could carry it;
  - X-3 could exempt test code that builds every type, such as the `switch` in `CipherSettingPersistenceTests`;
  - a server rule that a state the client sends is checked against its setting before a machine is built. The keys
    route takes any valid `upcomingKey` of 1 to 40 letters, though Core says it is always as long as the key.
- [ ] **Three proposals from the review of 2026-12-29 (Porta and Quagmire III), to decide:**
  - U-29 names "`ALPHABET` and the letter wheel in `cipher-kit`", and its violation covers only a page or
    `shared-domain`. `keywordAlphabet` and `missingLetters` now sit beside `ALPHABET` in `ui/alphabet.ts`. It could say
    "`ALPHABET` and the helpers beside it", and count a new A–Z literal in `cipher-kit` outside that file;
  - X-8 and the table of changes that cross layers say "class map" as if `MongoMappings.cs` must be edited for every
    property. `AutoMap` covers a plain one, as it did for the Vigenère `alphabet`. They could ask for an integration
    test that pins the stored element name instead;
  - D-8 says a cipher that "uses another alphabet" is a new type, yet Quagmire III is a variant with its own order of
    A–Z. It could say "symbols other than A–Z", which is what the glyph cipher is.
- [ ] A browser tab still running the bundle from before Quagmire III keeps a setting's `alphabet` when the variant is
  changed, and the server refuses the save with "The … variant has no alphabet of its own". A reload fixes it. It is the case the U-11 proposal of 2026-12-20
  describes, so it is settled with that one.
- [ ] The Vigenère summary line spaces out the variant id, so the first variant reads "Vigenere" without its accent. A
  plug-in's `summarize` has no catalog to read the name from.
- [ ] **Guides for the parts that have none:** `Tests/E2E`, `infra` and `docs`. The first needs the rule that a step
  which leads to another page waits for that page.
- [ ] **The UI plan closes** when the scenarios and checks above are done (D-6). Until then it is the record of how the
  two pages were designed.
- [ ] The [architecture review](https://claude.ai/artifact/VD2VercL79vvwqEr2S8YJE) of 2026-12-19 still shows the first
  draft of the reviewer's instructions.
