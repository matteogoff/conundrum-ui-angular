# CLAUDE.md — Conundrum (repository root)

Top-level guidance for the Conundrum stack. See [README.md](README.md) for the
overview, and each part's own `CLAUDE.md` for detail. Read the relevant part's
file before working inside it.

## The stack

Conundrum is a cipher-machine simulator in three layers:

| Part | Path | Stack | Part-level guide |
| --- | --- | --- | --- |
| **Core** (engine + models) | [`Conundrum.Core/`](Conundrum.Core/) | .NET 10 libraries | [Conundrum.Core/CLAUDE.md](Conundrum.Core/CLAUDE.md) |
| **Server** (Web API + host) | [`conundrum-ui-angular.Server/`](conundrum-ui-angular.Server/) | ASP.NET Core 10 | [conundrum-ui-angular.Server/CLAUDE.md](conundrum-ui-angular.Server/CLAUDE.md) |
| **Client** (UI) | [`conundrum-ui-angular.client/`](conundrum-ui-angular.client/) | Angular 22 + Nx 23 + Vite (`@angular/build`) + Native Federation + Elf | [conundrum-ui-angular.client/CLAUDE.md](conundrum-ui-angular.client/CLAUDE.md) |
| **Infra** (Azure environments) | [`infra/`](infra/) | Terraform (azurerm 4, azuread 3) + PowerShell scripts | [infra/README.md](infra/README.md) |

Dependency direction: **Client → Server → Core**. The client never imports
server/core code (it shares only JSON shapes); the server references Core; Core
depends on neither.

## Architecture rules

These ten rules hold in every layer. Each layer's guide adds its own: `C-n`
(Core), `S-n` (Server), `U-n` (Client). **The ids are stable**: cite them in
reviews and pull requests, add new rules at the end, and never renumber or
reuse one. A concern that no rule covers is a proposal for a new rule, not a
violation.

- **X-1 One-way dependencies.** Client → Server → Core. Core has no web,
  storage or logging concerns. *Violation:* a Core project referencing ASP.NET,
  MongoDB or a logging package; client code importing server or Core code.
- **X-2 Cipher rules live in Core.** Every cipher transformation, and every
  type's reference data (wirings, alphabets, presets), lives in
  `Conundrum.Core` and runs on the server. *Violation:* substitution, stepping
  or wiring maths in a controller, a handler or any TypeScript file.
- **X-3 Add, don't edit.** A new cipher type, Enigma model, preset or page
  arrives as new classes plus one registration. *Violation:* a new `if` or
  `switch` arm on a type or model name in code that existed before the change.
- **X-4 One seam per cipher type.** Server: keyed services under the setting
  discriminator. Client: one federated remote exposing a `CipherPlugin`. Core:
  catalog data plus parts behind interfaces. *Violation:* the words Enigma or
  Caesar in a controller, repository, page, host or shared library.
- **X-5 Private by default.** Every `/api` call needs a token. Every query
  takes the owner, which comes from `ICurrentUser`. Another user's id answers
  404. *Violation:* a repository method with no owner argument; `OwnerUserId`
  read from a request body; a 403 that confirms an id exists.
- **X-6 Three shapes, mapped at the edges.** Wire DTOs
  (`conundrum_ui_angular.Server.Models`), domain models (`Conundrum.Model`) and
  storage mapping (`Persistence/MongoMappings.cs`) stay separate. The two model
  families are not interchangeable; check the namespace. *Violation:* a
  controller returning a `Conundrum.Model` type; a BSON or Newtonsoft attribute
  on a domain class.
- **X-7 Stateless server, stateful machines.** Every request builds a fresh
  machine; the client sends the setting and the state with each keys call.
  *Violation:* a machine registered in DI or cached between requests; a
  server-side session for a message.
- **X-8 Stored strings are permanent.** Discriminators (`"Enigma"`,
  `"Caesar"`), collection names and document shapes are data, so a model change
  is a storage change. *Violation:* a renamed `MachineType`; a new model
  property with no class map, DTO and upgrade path.
- **X-9 Fail fast, no secrets in source.** Missing sign-in or database
  configuration stops start-up. Connection strings and keys come from Key
  Vault, user secrets or environment variables. *Violation:* a secret in
  `appsettings*.json` or source; a request-time null check for configuration
  that start-up should have validated.
- **X-10 Errors are problem details.** Every API failure returns problem
  details, and the client turns them into one sentence with `describeApiError`.
  *Violation:* a bare string or anonymous object as an error body; a status
  code shown to the user.

Each layer guide ends its rules with **Documented exceptions** (departures that
exist today, with what retires each one) and **Planned direction** (work that
isn't a rule yet). Don't copy an exception into new code, and don't flag the
absence of planned work, only a change that makes it harder.

## Key facts

- **The server needs a MongoDB connection string.** Cipher settings live in a
  document DB (local MongoDB via `docker compose up -d mongo` on :27018, or Azure
  Cosmos DB for MongoDB). `VaultUri` is optional: when set (a deployed site sets
  it; the local run profiles don't) Key Vault is loaded with
  `DefaultAzureCredential`. User secrets override
  `appsettings.Development.json` — check them before assuming which DB you hit.
- **The API requires Entra ID sign-in.** Every `/api` call needs a bearer token,
  and settings are scoped to the caller (`ownerUserId`). The server won't start
  without `AzureAd:ClientId`, except in the `Testing` environment, which accepts
  an `X-Test-User` header instead (integration + API E2E tests). A local dev
  host signs in with the **Conundrum (dev, local)** registrations
  (`infra/stacks/local`); their ids are committed in
  `appsettings.Development.json` and the client's `auth.settings.development.ts`
  (see [infra/README.md](infra/README.md#local-sign-in)).
- **`Conundrum.Core` is a separate git repo**, nested here and untracked (not a
  submodule). Commit Core changes there, and never `git add` the folder to this
  repo. It is deliberately not in `.gitignore`: ignore files would hide it from
  workspace search.

## Changes that cross layers

| Change | Touches, in order |
| --- | --- |
| A model property (add or rename) | `Conundrum.Model` (Core repo) → `Persistence/MongoMappings.cs` → the DTO in `Models/` → the type's mapper in `Ciphers/<Type>/` → the model in the cipher's client remote → `WorkspaceService`'s `VERSION` if saved messages hold the shape, unless the property is optional and its absence keeps the old meaning (U-11) → the docs. |
| A new cipher type | A Core project → the server's `Ciphers/<Type>/`, `Add<Type>()`, class map and `Dockerfile` → a client remote, both federation manifests, the host's `serve.dependsOn`, the `Dockerfile` build list and `/.vscode`. Each guide has the steps under "A new cipher type". |
| A new Enigma model | A catalog entry and its historical vectors in Core. The server and client read the catalog, so neither changes. |
| An API route or shape | The DTO and controller → the `.http` file → `CipherApiService` or the plug-in's model → the API E2E suite. |

**Merge order:** Core first (`dev` → `main` in its repo), then this repo. CI
here builds against Core's `main`; set the repository variable `CORE_REF` while
a Core change is still in review.

## Run

```bash
# Whole stack the easy way — server's SPA proxy launches the client:
cd conundrum-ui-angular.Server && dotnet run     # API+Swagger https://localhost:7020/swagger

# Or run parts manually:
docker compose up -d mongo                        # local MongoDB on :27018
cd conundrum-ui-angular.client && npm start       # host :50700 + remotes :50710–:50750
cd conundrum-ui-angular.client && npx nx serve encryptDecrypt   # one remote :50710
```

In VS Code, use the configs in `/.vscode/launch.json` (e.g. **Full stack (API +
Web)**), backed by `/.vscode/tasks.json`.

Ports: host **50700**, encrypt-decrypt (Messages) **50710**, settings-config **50720**,
Enigma plug-in **50730**, Caesar plug-in **50740**, Vigenère plug-in **50750**,
API **7020** (https) / **5080** (http).

## Test

```bash
dotnet test Conundrum.Core/Conundrum.Core.sln     # cipher engine — xUnit
dotnet test conundrum-ui-angular.sln              # server unit + integration (Docker/Testcontainers)

cd conundrum-ui-angular.client
npx nx run-many -t test           # all client projects — Vitest (@angular/build:unit-test)
npx nx test shared-domain         # one project
```

- **Runners:** .NET = xUnit (server integration tests start a `mongo:7`
  container, so Docker must be running); client = Vitest everywhere.
- Manual API checks: Swagger or the
  [`.http`](conundrum-ui-angular.Server/conundrum-ui-angular.Server.http) file.
- **CI** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)): every push runs
  **lint** (`dotnet format --verify-no-changes` + build with `-warnaserror` for
  the server and all .NET tests; ESLint and a library type-check for the client)
  and the server and client **unit tests**. PRs to `main` also run the server
  **integration tests** and the **E2E** suites, which drive the Docker image.
  **CI passed** rolls up a PR; a push reports **Push checks passed** instead. It
  checks out `Conundrum.Core` at `main` (override with the repo variable
  `CORE_REF`), so merge Core changes the server needs first.
- **E2E** (`Tests/E2E`, Reqnroll + Playwright) is black-box: it needs a running
  app in the `Testing` environment. `CONUNDRUM_E2E_TEST_SIGN_IN=true` signs the
  browser in without Microsoft (`TestSignIn.cs`). Commands are in
  [README.md](README.md#end-to-end-tests).
- **Before calling a change done**, run what CI runs for the layers it touches:
  Core `dotnet format Conundrum.Core.sln --verify-no-changes` and `dotnet test`;
  server `dotnet format` on the project, then `dotnet test`; client
  `npx nx run-many -t lint test`. A change to routes, sign-in or federation
  wiring also needs the E2E suites.

## Build

```bash
dotnet build Conundrum.Core/Conundrum.Core.sln
dotnet build conundrum-ui-angular.Server/conundrum-ui-angular.Server.csproj
cd conundrum-ui-angular.client && npx nx run-many -t build
# Container (build from repo root so both projects are in context):
docker build -t conundrum -f conundrum-ui-angular.Server/Dockerfile .
```

## Deploy (Azure)

Environments (`prod`, plus optional `uat`/`beta`) are Terraform in [`infra/`](infra/):
three stacks per environment applied in order (foundation → identity → app) via
`infra/scripts/tf.ps1`, then `infra/scripts/deploy-app.ps1` builds the image with
that environment's Entra client ids and deploys it. One App Service serves both
the SPA and the API. See [infra/README.md](infra/README.md).

## Solutions

- `conundrum-ui-angular.sln` — server + client (the runnable app), plus `docs/` and
  `infra/` as NoTargets projects (files only, no build output).
- `Conundrum.Core/Conundrum.Core.sln` — the engine libraries + their tests.

## Conventions

- **.NET:** net10.0 (SDK pinned in `global.json`), nullable + implicit usings enabled, XML doc comments on
  public members.
- **Angular:** Nx-driven, standalone + OnPush; import shared code via
  `@conundrum/shared-domain` and `@conundrum/cipher-kit`; anything about one
  cipher lives in its own remote (`apps/cipher-*`), which the pages find by type;
  settings CRUD goes through `CipherApiService` at relative `/api`, and shared
  state through the Elf repositories. Remote names are wired in multiple places —
  see the client `CLAUDE.md` before renaming/adding. Use `npm ci` (npm 10.9
  `npm install` without a lockfile crashes; use `npx npm@11 install` to change
  deps).
- **Branches:** the default branch is `main` in both repos, and changes reach it
  by pull request. Work on `dev` in both repos, or on a short-lived branch cut
  from it. `dev` is long-lived: keep it when its pull request merges, and bring
  it up to `main` before starting the next change. Commit only when asked.
- **Prefer the extensible design.** The app is a demo of complex software
  design, so when a shortcut and a seam both work, build the seam (X-3, X-4).
- **Docs move with code.** A change to a pattern updates its rule in the
  matching guide and the today / partly / planned badges on the pages in
  [`docs/architecture/`](docs/architecture/).
- **Open work is one list.**
  [docs/architecture/pending.md](docs/architecture/pending.md) holds everything
  the docs mark partly or planned and every known gap. Delete an item when it's
  done, with its badge and its exception in the guide; add one when a review
  finds a gap that isn't fixed in the same change.
- **Reviews cite the rules.** [REVIEW.md](REVIEW.md) says how a change is
  reviewed against them, and the `architecture-reviewer` agent
  (`.claude/agents/`) does it adversarially: ask for it before opening a pull
  request. Its verdict is advice (D-5).
- **Decisions are logged** in
  [docs/architecture/decisions.md](docs/architecture/decisions.md), one dated
  entry each. A rule that comes from a decision cites it (`D-n`).
