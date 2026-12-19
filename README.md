# Conundrum

A cipher-machine simulator. Configure classic encryption devices — a Caesar
cipher and a full **Enigma** machine — and encode/decode messages through them
from a web UI backed by a .NET API.

The repository is a full stack in three parts:

| Part | Path | Tech | Description |
| --- | --- | --- | --- |
| **Core** | [`Conundrum.Core/`](Conundrum.Core/) | .NET 10 class libraries | The cipher engine and domain models. No web dependencies. |
| **Server** | [`conundrum-ui-angular.Server/`](conundrum-ui-angular.Server/) | ASP.NET Core 10 Web API | HTTP API over the engine, cipher settings in a document DB (MongoDB / Cosmos DB for MongoDB), and SPA host. |
| **Client** | [`conundrum-ui-angular.client/`](conundrum-ui-angular.client/) | Angular 22 + Nx + Vite + Native Federation + Elf | The web UI: a host shell lazy-loading micro-frontend remotes that share one Elf store. |

Each part has its own `README.md` and `CLAUDE.md` with deeper detail. This file
covers how the pieces fit together and how to **run and test** the whole stack.

## Architecture at a glance

```
Browser
   │
   ▼
conundrum-ui-angular.client  (Angular host :50700 + remotes :50710–:50740)
   │  HTTP /api/*  (dev: proxied · prod: same origin)
   ▼
conundrum-ui-angular.Server  (ASP.NET Core Web API)
   │  references
   ▼
Conundrum.Core  (Conundrum.Model · Conundrum.Crypto · Conundrum.Caesar · Conundrum.Enigma)
   │
   ▼
MongoDB / Cosmos DB for MongoDB   +   Azure Key Vault (optional)   +   App Insights
```

- The **client** calls relative `/api` routes. In development the Angular
  dev-server proxies `/api` to the API; in production the API serves the built
  Angular app from the same origin.
- The **server** wraps the `Conundrum.Core` engine in controllers and stores
  cipher settings as documents in the `Ciphers` collection.
- The **core** has no knowledge of the web layer and can be used standalone.

The Visual Studio solution `conundrum-ui-angular.sln` ties the server and client
together; `Conundrum.Core/Conundrum.Core.sln` builds the engine and its tests.

## Prerequisites

- **.NET 10 SDK** (the version is pinned in [`global.json`](global.json))
- **Node.js `^22.22.3` or `^24.15.0`** (required by Angular 22) and npm
- **Docker** — local MongoDB (`docker compose up -d mongo`, port 27018) and the
  server integration tests (Testcontainers).
- Optional **Azure auth** (e.g. `az login`) when `VaultUri` is set (the run
  profiles set it) so Key Vault secrets load via `DefaultAzureCredential`.

## Running the stack

### Easiest: let the server launch the client

The server uses the ASP.NET **SPA proxy**, which starts the Angular app for you.

```bash
cd conundrum-ui-angular.Server
dotnet run                       # or: dotnet run --launch-profile https
```

- API + Swagger: <https://localhost:7020/swagger>
- The Angular client is started automatically and proxied.
- Open the app at <https://localhost:50700> and sign in with a work, school or personal Microsoft
  account. Local runs use their own Entra registrations; see
  [infra/README.md](infra/README.md#local-sign-in).

### From VS Code

`/.vscode/launch.json` defines ready-made configurations (backed by
`/.vscode/tasks.json`):

- **API (.NET)** — API only, opens Swagger.
- **API + SPA proxy (.NET)** — API that auto-launches the Angular app.
- **Web: shell + remotes (Edge/Chrome)** — the federation host + its remotes on
  <https://localhost:50700>.
- **Web: …only** — a single remote standalone: a page (`:50710` / `:50720`) or a
  cipher with sample data (`:50730` / `:50740`).
- **Full stack (API + Web)** — compound that runs the API and web together.

### Running the parts manually

```bash
# Local document DB
docker compose up -d mongo

# API (launch profile sets VaultUri; env var forces local Mongo)
cd conundrum-ui-angular.Server && dotnet run
#   ConnectionStrings__ConundrumDBConnection=mongodb://localhost:27018 dotnet run --no-launch-profile

# Client: host shell + its remotes (Native Federation)
cd conundrum-ui-angular.client && npm ci && npm start   # https://localhost:50700
# or a single remote
cd conundrum-ui-angular.client && npx nx serve encryptDecrypt   # :50710
```

Dev ports: host **50700**, Messages remote **50710**, Settings
remote **50720**, Enigma plug-in **50730**, Caesar plug-in **50740**, API **7020**
(https) / **5080** (http).

## Testing

```bash
# Cipher engine (xUnit)
dotnet test Conundrum.Core/Conundrum.Core.sln

# Server: unit + integration (integration tests need Docker)
dotnet test conundrum-ui-angular.sln

# Client — Vitest for every project
cd conundrum-ui-angular.client
npx nx run-many -t test
npx nx run-many -t lint
```

### End-to-end tests

The suites in `Tests/E2E` drive a running app in the `Testing` environment, where
an `X-Test-User` header replaces Microsoft sign-in. To run them the way CI does,
against the production image (after `docker compose up -d mongo`):

```bash
docker build -t conundrum:e2e -f conundrum-ui-angular.Server/Dockerfile .
docker run -d --name conundrum-e2e -p 8080:8080 \
  -e ASPNETCORE_ENVIRONMENT=Testing -e ASPNETCORE_HTTP_PORTS=8080 \
  -e ConnectionStrings__ConundrumDBConnection=mongodb://host.docker.internal:27018 \
  -e Mongo__DatabaseName=conundrum-e2e -e Mongo__SeedPresets=true \
  -e "ApplicationInsights__ConnectionString=InstrumentationKey=00000000-0000-0000-0000-000000000000;IngestionEndpoint=http://localhost:9/;LiveEndpoint=http://localhost:9/" \
  conundrum:e2e

dotnet build Tests/E2E/Conundrum.E2E.sln
pwsh Tests/E2E/Conundrum.E2E.Ui/bin/Debug/net10.0/playwright.ps1 install chromium   # once

export CONUNDRUM_E2E_API_URL=http://localhost:8080 CONUNDRUM_E2E_UI_URL=http://localhost:8080
export CONUNDRUM_E2E_TEST_SIGN_IN=true   # signs the browser in as a test user
dotnet test Tests/E2E/Conundrum.E2E.sln
```

### Continuous integration

[`ci.yml`](.github/workflows/ci.yml) runs these on GitHub:

| | Every push | Pull request to `main` |
| --- | --- | --- |
| Lint (server, client) | yes | yes |
| Unit tests (server, client) | yes | yes |
| Integration tests | | yes |
| End-to-end tests (API, browser) | | yes |

### By hand

For manual API checks use Swagger (<https://localhost:7020/swagger>) or the
[`.http`](conundrum-ui-angular.Server/conundrum-ui-angular.Server.http) file.

## Building

```bash
dotnet build Conundrum.Core/Conundrum.Core.sln
dotnet build conundrum-ui-angular.Server/conundrum-ui-angular.Server.csproj
cd conundrum-ui-angular.client && npx nx run-many -t build   # host + remotes → dist/
```

### Docker

A multi-stage [`Dockerfile`](conundrum-ui-angular.Server/Dockerfile) builds the
Angular host + remotes and the .NET API into one runtime image (exposes
8080/8081), serving remotes from `/remotes/<name>/`. Build from the repo root so
all projects (including `Conundrum.Core`) are in the context:

```bash
docker build -t conundrum -f conundrum-ui-angular.Server/Dockerfile .
docker run -p 8080:8080 -e ConnectionStrings__ConundrumDBConnection="mongodb://host.docker.internal:27018" conundrum
```

Supply the connection string (or `VaultUri` + Azure credentials) at runtime.

## Where to go next

- Cipher engine internals → [`Conundrum.Core/README.md`](Conundrum.Core/README.md)
- API endpoints, persistence, config → [`conundrum-ui-angular.Server/README.md`](conundrum-ui-angular.Server/README.md)
- Front-end / Native Federation / Elf → [`conundrum-ui-angular.client/README.md`](conundrum-ui-angular.client/README.md)
