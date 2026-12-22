# Review instructions — Conundrum

How to review a change in this repository. The rules themselves are in the
`CLAUDE.md` guides; this file says how to apply them and what to leave alone.
The `architecture-reviewer` agent (`.claude/agents/`) reads it too, so both
kinds of review hold a change to the same standard.

## The rulebook

| Ids | Where | Covers |
| --- | --- | --- |
| `X-1` to `X-10` | [CLAUDE.md](CLAUDE.md) | Every layer |
| `C-n` | [Conundrum.Core/CLAUDE.md](Conundrum.Core/CLAUDE.md) | The engine and models |
| `S-n` | [conundrum-ui-angular.Server/CLAUDE.md](conundrum-ui-angular.Server/CLAUDE.md) | The API, identity and persistence |
| `U-n` | [conundrum-ui-angular.client/CLAUDE.md](conundrum-ui-angular.client/CLAUDE.md) | The Angular client |
| `D-n` | [docs/architecture/decisions.md](docs/architecture/decisions.md) | Why a rule exists |

- Read the guide of every layer a change touches before judging it.
- An architecture finding cites a rule id and quotes the line that breaks it.
- A concern that no rule covers is a **rule gap**: report it as a proposed
  rule, not as a violation.

## Look for the missing half

Most architecture breaks here are a change that is right where it was made
and incomplete elsewhere. Check every change for these:

- **A model property** added or renamed without its class map in
  `MongoMappings.cs`, the DTO, the type's mapper, the model in the cipher's
  client remote, or a raised `VERSION` in `workspace.service.ts` when saved
  messages hold the shape (X-6, X-8, U-11). An optional field whose absence
  keeps the old meaning doesn't raise it.
- **Cipher-type code** outside `Ciphers/<Type>/`, `apps/cipher-<type>/` or the
  type's Core project (X-3, X-4, U-2).
- **A new route** that isn't under `api/v2/`, or an owner-scoped one with no
  integration test that a second user is answered 404 (S-17, S-20, X-5).
- **A repository method** that doesn't take the owner, or that
  `InMemoryCipherSettingsRepository` doesn't honour the same way (S-6).
- **A change to `CipherPlugin`** or its component interfaces without every
  cipher remote and the made-up plug-ins in the specs (U-17).
- **A new machine or part** without the settings round trip, identity fields
  included, and its tests (C-4, C-9).
- **A renamed or added remote** without every place its name is wired: see
  "Native Federation" in the client guide.
- **A new project reference, package or library export.** Check its
  direction against X-1, C-1, U-15 and U-16, and a store export against U-28.
- **A server limit** such as `CipherKeysRequest.MaxInput` changed without the
  client's copy, or the copy without the limit (U-30).
- **A server change that needs an unmerged Core change.** CI builds against
  Core's `main`, so the pull request must say which Core change it waits for.
- **A pattern changed** with no update to its rule in the guide, or to the
  today / partly / planned badges on the pages in `docs/architecture/`.
  Report it as a concern against the rule whose text is now out of date.

## Exceptions and planned work

- Each layer guide lists "Documented exceptions". The accepted ones, and the
  gaps to fix, are known: don't report them as they stand.
- Do report a change that copies a listed gap into new code, widens one, or
  adds a departure that no guide records.
- Don't report the absence of anything under "Planned direction". Do report a
  change that makes a planned item harder.

## Severity

Judge by how hard the break is to undo once it has merged.

- **Blocker:** breaks a rule in a way that spreads or sticks: a dependency
  direction, a seam, owner scoping, a secret, a stored shape or a released
  route. Owner scoping (X-5) and secrets in source (X-9) come first.
- **Concern:** breaks a rule in one place, where the fix stays in that place;
  erodes a rule; or makes planned work harder. Most experience rules (U-19
  to U-27) land here.

## Not findings

- Style, naming and formatting, and anything `dotnet format`, the
  warnings-as-errors build, ESLint or the type-check already rejects. CI runs
  all of them.
- Generated files: Reqnroll's `*.feature.cs`, `dist/`, and the contents of
  `package-lock.json` (the dependency change itself is fair game).
- These, which are designed and look wrong at first sight:
  - The `X-Test-User` sign-in. It exists only in the `Testing` environment
    (S-14).
  - The Entra client ids in `appsettings.Development.json` and
    `auth.settings*.ts`. They are public identifiers, not secrets.
  - `api/encrypt` taking only Enigma settings.
  - `HttpClient` in `HttpCipherGateway` and `CipherRegistry` (U-8).
  - Paste mode and the Test panel calling the keys route outside `KeyQueue`
    (U-10).
  - A real type name such as `'Enigma'` in a spec's test data (U-18).

## Before comparing

- The base branch is `main`. Work happens on `dev`, which is long-lived.
- `Conundrum.Core/` is a separate, nested repository with its own history.
  Its changes are in its own diff (`git -C Conundrum.Core diff main...HEAD`).
