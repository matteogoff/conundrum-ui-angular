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

## Golden rules

- **Cipher logic lives in `Conundrum.Core` only.** Don't reimplement encoding in
  the server or client — call the engine / the API.
- **Don't break the Client → Server → Core direction.** No web concerns in Core;
  no server/core imports in the client.
- **The server needs a MongoDB connection string.** Cipher settings live in a
  document DB (local MongoDB via `docker compose up -d mongo` on :27018, or Azure
  Cosmos DB for MongoDB). `VaultUri` is optional: when set (the run profiles set
  it) Key Vault is loaded with `DefaultAzureCredential`. User secrets override
  `appsettings.Development.json` — check them before assuming which DB you hit.
- **The API requires Entra ID sign-in.** Every `/api` call needs a bearer token,
  and settings are scoped to the caller (`ownerUserId`). The server won't start
  without `AzureAd:ClientId`, except in the `Testing` environment, which accepts
  an `X-Test-User` header instead (integration + API E2E tests). A local dev
  host signs in with the **Conundrum (dev, local)** registrations
  (`infra/stacks/local`); their ids are committed in
  `appsettings.Development.json` and the client's `auth.settings.development.ts`
  (see [infra/README.md](infra/README.md#local-sign-in)).
- **Secrets never get committed.** DB connection strings and keys come from Key
  Vault / user secrets / env vars, not `appsettings.json` or source.
- **Two parallel model families exist** — `Conundrum.Model` (domain/persistence)
  and `conundrum_ui_angular.Server.Models` (web DTOs). They are not
  interchangeable; check the namespace. Keep `Conundrum.Model` storage-agnostic:
  BSON mapping lives in the server's `Persistence/MongoMappings.cs`.
- **`Conundrum.Core` is a separate git repo** (nested, not yet a submodule of this
  one). Commit Core changes there.

## Run

```bash
# Whole stack the easy way — server's SPA proxy launches the client:
cd conundrum-ui-angular.Server && dotnet run     # API+Swagger https://localhost:7020/swagger

# Or run parts manually:
docker compose up -d mongo                        # local MongoDB on :27018
cd conundrum-ui-angular.client && npm start       # host :50700 + remotes :50710–:50740
cd conundrum-ui-angular.client && npx nx serve encryptDecrypt   # one remote :50710
```

In VS Code, use the configs in `/.vscode/launch.json` (e.g. **Full stack (API +
Web)**), backed by `/.vscode/tasks.json`.

Ports: host **50700**, encrypt-decrypt (Messages) **50710**, settings-config **50720**,
Enigma plug-in **50730**, Caesar plug-in **50740**, API **7020** (https) /
**5080** (http).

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
  cipher lives in its own remote (`apps/cipher-*`), which the pages find by type; all API access goes through `CipherApiService` at
  relative `/api`, and shared state through the Elf `CiphersRepository`. Remote
  names are wired in multiple places — see the client `CLAUDE.md` before
  renaming/adding. Use `npm ci` (npm 10.9 `npm install` without a lockfile
  crashes; use `npx npm@11 install` to change deps).
- Commit only when asked; this is a single-`master`-branch repo.
