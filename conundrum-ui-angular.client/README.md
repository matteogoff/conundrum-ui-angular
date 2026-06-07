# conundrum-ui-angular.client

The Angular front end for **Conundrum**, a cipher-machine simulator. It is an
**Nx monorepo** built with **Angular 19** and **Webpack Module Federation**: a
host shell that lazy-loads independently deployable micro-frontends (remotes),
plus a shared domain library.

The UI talks to the ASP.NET Core API in
[`conundrum-ui-angular.Server`](../conundrum-ui-angular.Server/), which also
serves the built client and proxies `/api` during development.

## Workspace layout

| Project | Path | Type | MF role | Dev port |
| --- | --- | --- | --- | --- |
| `conundrum-ui-angular.client` | `src/` (root) | application | **host / shell** | 50700 |
| `encryptDecrypt` | `apps/encrypt-decrypt/` | application | **remote** | 50710 |
| `settingsConfig` | `apps/settings-config/` | application | **remote** | — |
| `shared-domain` | `libs/shared-domain/` | library | shared code | — |

- **Host** (`conundrum-ui-angular.client`) — the shell. NgModule-based
  (`AppModule`), owns the top-level navigation and router, and lazy-loads each
  remote's exposed `./Routes`. Config: `module-federation.config.ts`,
  `project.json`.
- **Remotes** — standalone-component feature apps. Each exposes `./Routes` via
  its `module-federation.config.ts` and can be built/served on its own.
  - `encryptDecrypt` — the Encrypt/Decrypt screen.
  - `settingsConfig` — cipher settings management.
- **`shared-domain`** (`@conundrum/shared-domain`) — TypeScript path alias for
  code shared by host and remotes: API models, the `CipherApiService` HTTP
  client, and the Elf state store.

## Architecture

### Module Federation topology

```
              host: conundrum-ui-angular.client  (port 50700)
                         │  lazy import('<remote>/Routes')
            ┌────────────┴─────────────┐
            ▼                          ▼
   encryptDecrypt (50710)        settingsConfig
   remote: ./Routes              remote: ./Routes
            └────────────┬─────────────┘
                         ▼
              @conundrum/shared-domain
        (models · CipherApiService · Elf store)
```

- Remote names (`encryptDecrypt`, `settingsConfig`) are declared in the host's
  `module-federation.config.ts` (`remotes: [...]`) and matched by the dynamic
  imports in [src/app/app-routing.module.ts](src/app/app-routing.module.ts).
- TypeScript can't resolve runtime-federated modules, so
  [src/remotes.d.ts](src/remotes.d.ts) declares them for the compiler, and
  `tsconfig.base.json` maps `@conundrum/shared-domain` and the `*/Routes`
  aliases.
- Both `main.ts` files defer to a `bootstrap.ts` (`import('./bootstrap')`) — the
  dynamic-import boundary Module Federation requires for shared-dependency
  negotiation.

### Shared domain

- **Models** (`models/`) — `enigma.models.ts` (mirrors the .NET
  `EnigmaMachineSetting` hierarchy in `Conundrum.Core`), `encode.models.ts`
  (request/response DTOs), `cipher-assignment.ts` (recipient + time-window
  assignments).
- **`CipherApiService`** — the single typed `HttpClient` wrapper for the API,
  rooted at the relative `/api` path so the same code works behind the dev proxy
  and the production wwwroot.
- **State** — `ciphers.repository.ts`, an [Elf](https://ngneat.github.io/elf/)
  entity store (`@ngneat/elf`) keyed by Mongo `id`, shared so both remotes read
  and write the same cipher list.

### API connection

`CipherApiService` issues requests to relative `/api/...`. In development,
[src/proxy.conf.js](src/proxy.conf.js) forwards `/api` (and `/weatherforecast`)
to the .NET server (default `https://localhost:7020`, overridable via
`ASPNETCORE_HTTPS_PORT` / `ASPNETCORE_URLS`). In production the API serves the
built SPA from the same origin, so no proxy is needed.

## Getting started

```bash
npm install
```

### Run

The `start` script uses `run-script-os` to pick a platform-specific HTTPS serve
command, and `prestart` runs `aspnetcore-https.js` to generate dev certificates.
Normally the .NET server starts the client for you via its SPA proxy
(`dotnet run` in `conundrum-ui-angular.Server`); to run the client directly:

```bash
npm start            # HTTPS dev server on https://localhost:50700 (SPA-proxy aware)
# or, with the Nx CLI directly:
npx nx serve         # host + remotes via module-federation-dev-server
```

`nx serve` on the host uses the `module-federation-dev-server`, which also spins
up the remotes so the federated graph resolves.

### Build

```bash
npx nx build                     # build the host (production by default)
npx nx build encryptDecrypt      # build a single remote
npx nx run-many -t build         # build everything
```

Host output goes to `dist/conundrum-ui-angular.client`.

### Test & lint

```bash
npx nx test                      # host unit tests (Karma + Jasmine)
npx nx test encryptDecrypt       # remote/library tests (Jest)
npx nx run-many -t test
npx nx lint <project>            # ESLint
```

> Note: the **host** uses the Angular Karma/Jasmine builder for tests, while the
> **remotes and `shared-domain`** use Jest (`@nx/jest`). Check a project's
> `project.json`/`jest.config.ts` for which applies.

## Tooling

- **Nx 20.7** — task running, caching, and the project graph (`nx.json`).
- **Angular 19.2**, **TypeScript 5.7**, **RxJS 7.8**, **zone.js**.
- **`@nx/module-federation`** + `@module-federation/enhanced` — federation.
- **`@ngneat/elf`** (+ `elf-entities`) — reactive state.
- **Application Insights** (`@microsoft/applicationinsights-web` /
  `-angularplugin-js`) — telemetry.
- **ESLint** + **Prettier**.

## Conventions

- Default style files are **CSS**; the host generates **non-standalone**
  components (NgModule), while remotes use **standalone** components and modern
  control-flow templates (`@for`, `@if`).
- Import shared code via the `@conundrum/shared-domain` alias, never deep
  relative paths into `libs/`.
- New cross-cutting models, API calls, or state belong in `shared-domain` and
  must be re-exported from its `src/index.ts`.
