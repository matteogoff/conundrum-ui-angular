# CLAUDE.md — Conundrum (repository root)

Top-level guidance for the Conundrum stack. See [README.md](README.md) for the
overview, and each part's own `CLAUDE.md` for detail. Read the relevant part's
file before working inside it.

## The stack

Conundrum is a cipher-machine simulator in three layers:

| Part | Path | Stack | Part-level guide |
| --- | --- | --- | --- |
| **Core** (engine + models) | [`Conundrum.Core/`](Conundrum.Core/) | .NET 8 libraries | [Conundrum.Core/CLAUDE.md](Conundrum.Core/CLAUDE.md) |
| **Server** (Web API + host) | [`conundrum-ui-angular.Server/`](conundrum-ui-angular.Server/) | ASP.NET Core 8 | [conundrum-ui-angular.Server/CLAUDE.md](conundrum-ui-angular.Server/CLAUDE.md) |
| **Client** (UI) | [`conundrum-ui-angular.client/`](conundrum-ui-angular.client/) | Angular 19 + Nx + Module Federation | [conundrum-ui-angular.client/CLAUDE.md](conundrum-ui-angular.client/CLAUDE.md) |

Dependency direction: **Client → Server → Core**. The client never imports
server/core code (it shares only JSON shapes); the server references Core; Core
depends on neither.

## Golden rules

- **Cipher logic lives in `Conundrum.Core` only.** Don't reimplement encoding in
  the server or client — call the engine / the API.
- **Don't break the Client → Server → Core direction.** No web concerns in Core;
  no server/core imports in the client.
- **`VaultUri` + Azure auth are required to run the server.** `Program.cs` reads
  Key Vault at startup; without `VaultUri` (set by the run profiles) and a logged-
  in Azure identity it throws immediately.
- **Secrets never get committed.** DB connection strings and keys come from Key
  Vault / user secrets / env vars, not `appsettings.json` or source.
- **Two parallel model families exist** — `Conundrum.Model` (domain/persistence)
  and `conundrum_ui_angular.Server.Models` (web DTOs). They are not
  interchangeable; check the namespace.

## Run

```bash
# Whole stack the easy way — server's SPA proxy launches the client:
cd conundrum-ui-angular.Server && dotnet run     # API+Swagger https://localhost:7020/swagger

# Or run parts manually:
cd conundrum-ui-angular.client && npm start       # host :50700 + remotes :50710/:50720
cd conundrum-ui-angular.client && npx nx serve encryptDecrypt   # one remote :50710
```

In VS Code, use the configs in `/.vscode/launch.json` (e.g. **Full stack (API +
Web)**), backed by `/.vscode/tasks.json`.

Ports: host **50700**, encrypt/decrypt **50710**, settings-config **50720**, API
**7020** (https) / **5080** (http).

## Test

```bash
dotnet test Conundrum.Core/Conundrum.Core.sln     # cipher engine — xUnit

cd conundrum-ui-angular.client
npx nx test                       # host shell — Karma/Jasmine
npx nx test encryptDecrypt        # remotes + shared-domain — Jest
npx nx run-many -t test           # all client projects
```

- **Test runners differ:** Core = xUnit; client host = Karma/Jasmine; client
  remotes + `shared-domain` = Jest. Don't assume one command covers everything.
- **The server has no test project yet** — verify via Swagger or the
  [`.http`](conundrum-ui-angular.Server/conundrum-ui-angular.Server.http) file.

## Build

```bash
dotnet build Conundrum.Core/Conundrum.Core.sln
dotnet build conundrum-ui-angular.Server/conundrum-ui-angular.Server.csproj
cd conundrum-ui-angular.client && npx nx build
# Container (build from repo root so both projects are in context):
docker build -t conundrum -f conundrum-ui-angular.Server/Dockerfile .
```

## Solutions

- `conundrum-ui-angular.sln` — server + client (the runnable app).
- `Conundrum.Core/Conundrum.Core.sln` — the engine libraries + their tests.

## Conventions

- **.NET:** net8.0, nullable + implicit usings enabled, XML doc comments on
  public members.
- **Angular:** Nx-driven; import shared code via `@conundrum/shared-domain`; all
  API access goes through `CipherApiService` at relative `/api`. Remote names are
  wired in multiple places — see the client `CLAUDE.md` before renaming/adding.
- Commit only when asked; this is a single-`master`-branch repo.
