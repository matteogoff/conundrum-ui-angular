# Conundrum

A cipher-machine simulator. Configure classic encryption devices — a Caesar
cipher and a full **Enigma** machine — and encode/decode messages through them
from a web UI backed by a .NET API.

The repository is a full stack in three parts:

| Part | Path | Tech | Description |
| --- | --- | --- | --- |
| **Core** | [`Conundrum.Core/`](Conundrum.Core/) | .NET 8 class libraries | The cipher engine and domain models. No web dependencies. |
| **Server** | [`conundrum-ui-angular.Server/`](conundrum-ui-angular.Server/) | ASP.NET Core 8 Web API | HTTP API over the engine, persistence (MongoDB/Cosmos), and SPA host. |
| **Client** | [`conundrum-ui-angular.client/`](conundrum-ui-angular.client/) | Angular 19 + Nx + Module Federation | The web UI: a host shell lazy-loading micro-frontend remotes. |

Each part has its own `README.md` and `CLAUDE.md` with deeper detail. This file
covers how the pieces fit together and how to **run and test** the whole stack.

## Architecture at a glance

```
Browser
   │
   ▼
conundrum-ui-angular.client  (Angular host :50700 + remotes :50710/:50720)
   │  HTTP /api/*  (dev: proxied · prod: same origin)
   ▼
conundrum-ui-angular.Server  (ASP.NET Core Web API)
   │  references
   ▼
Conundrum.Core  (Conundrum.Model · Conundrum.Crypto · Conundrum.Ceasar · Conundrum.Enigma)
   │
   ▼
MongoDB / Azure Cosmos DB   +   Azure Key Vault (secrets)   +   App Insights (telemetry)
```

- The **client** calls relative `/api` routes. In development the Angular
  dev-server proxies `/api` to the API; in production the API serves the built
  Angular app from the same origin.
- The **server** wraps the `Conundrum.Core` engine in controllers and persists
  cipher settings through a swappable DB adapter.
- The **core** has no knowledge of the web layer and can be used standalone.

The Visual Studio solution `conundrum-ui-angular.sln` ties the server and client
together; `Conundrum.Core/Conundrum.Core.sln` builds the engine and its tests.

## Prerequisites

- **.NET 8 SDK**
- **Node.js 20+** and npm
- **Azure auth** (e.g. `az login`) — the server reads secrets from Azure Key
  Vault at startup via `DefaultAzureCredential`, and requires the `VaultUri`
  environment variable (the run profiles already set it).
- A reachable **MongoDB** (or Cosmos) connection string in configuration/secrets
  for the persistence features.

## Running the stack

### Easiest: let the server launch the client

The server uses the ASP.NET **SPA proxy**, which starts the Angular app for you.

```bash
cd conundrum-ui-angular.Server
dotnet run                       # or: dotnet run --launch-profile https
```

- API + Swagger: <https://localhost:7020/swagger>
- The Angular client is started automatically and proxied.

### From VS Code

`/.vscode/launch.json` defines ready-made configurations (backed by
`/.vscode/tasks.json`):

- **API (.NET)** — API only, opens Swagger.
- **API + SPA proxy (.NET)** — API that auto-launches the Angular app.
- **Web: shell + remotes (Edge/Chrome)** — the federation host + both remotes on
  <https://localhost:50700>.
- **Web: …remote only** — a single remote standalone (`:50710` / `:50720`).
- **Full stack (API + Web)** — compound that runs the API and web together.

### Running the parts manually

```bash
# API (set VaultUri + be logged into Azure)
cd conundrum-ui-angular.Server && dotnet run

# Client: host shell + both remotes (Nx module-federation dev server)
cd conundrum-ui-angular.client && npm start      # https://localhost:50700
# or a single remote
cd conundrum-ui-angular.client && npx nx serve encryptDecrypt   # :50710
```

Dev ports: host **50700**, encrypt/decrypt remote **50710**, settings-config
remote **50720**, API **7020** (https) / **5080** (http).

## Testing

```bash
# Cipher engine (xUnit)
dotnet test Conundrum.Core/Conundrum.Core.sln

# Client — note the runner differs by project:
cd conundrum-ui-angular.client
npx nx test                      # host shell tests  → Karma/Jasmine
npx nx test encryptDecrypt       # remotes + shared-domain → Jest
npx nx run-many -t test          # everything
npx nx lint <project>            # ESLint
```

There is currently no automated test project for the server; verify it via
Swagger (<https://localhost:7020/swagger>) or the
[`.http`](conundrum-ui-angular.Server/conundrum-ui-angular.Server.http) file.

## Building

```bash
dotnet build Conundrum.Core/Conundrum.Core.sln
dotnet build conundrum-ui-angular.Server/conundrum-ui-angular.Server.csproj
cd conundrum-ui-angular.client && npx nx build      # host → dist/conundrum-ui-angular.client
```

### Docker

A multi-stage [`Dockerfile`](conundrum-ui-angular.Server/Dockerfile) builds the
Angular client and the .NET API into one runtime image (exposes 8080/8081).
Build from the repo root so both projects are in the context:

```bash
docker build -t conundrum -f conundrum-ui-angular.Server/Dockerfile .
```

Provide `VaultUri` and Azure credentials to the container at runtime.

## Where to go next

- Cipher engine internals → [`Conundrum.Core/README.md`](Conundrum.Core/README.md)
- API endpoints, persistence, config → [`conundrum-ui-angular.Server/README.md`](conundrum-ui-angular.Server/README.md)
- Front-end / Module Federation → [`conundrum-ui-angular.client/README.md`](conundrum-ui-angular.client/README.md)
