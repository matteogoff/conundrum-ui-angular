# conundrum-ui-angular.client

The Angular front end for **Conundrum**, a cipher-machine simulator. It is an
**Nx monorepo** built with **Angular 22**, the esbuild/**Vite**-based
`@angular/build` toolchain and **Native Federation**: a host shell that
lazy-loads independently deployable micro-frontends (remotes), plus two shared
libraries. Each cipher type is a remote of its own, found by the type's name. Unit tests run on **Vitest**; shared state lives in an **Elf**
store.

The UI talks to the ASP.NET Core API in
[`conundrum-ui-angular.Server`](../conundrum-ui-angular.Server/), which also
serves the built client in production.

## Workspace layout

| Project | Path | Type | Federation role | Dev port |
| --- | --- | --- | --- | --- |
| `conundrum-ui-angular.client` | `src/` (root) | application | **dynamic host / shell** | 50700 (HTTPS) |
| `encryptDecrypt` | `apps/encrypt-decrypt/` | application | **remote** | 50710 |
| `settingsConfig` | `apps/settings-config/` | application | **remote** | 50720 |
| `cipherEnigma` | `apps/cipher-enigma/` | application | **cipher remote** | 50730 |
| `cipherCaesar` | `apps/cipher-caesar/` | application | **cipher remote** | 50740 |
| `cipherVigenere` | `apps/cipher-vigenere/` | application | **cipher remote** | 50750 |
| `cipher-kit` | `libs/cipher-kit/` | library | shared singleton | — |
| `shared-domain` | `libs/shared-domain/` | library | shared singleton | — |

- **Host** — standalone Angular shell. Owns navigation and the router, shows the
  active message from the shared store, and lazy-loads each remote's exposed
  `./Routes` with `loadRemoteModule`. If a remote is down its route shows a
  "feature unavailable" page instead of breaking the shell.
- **Page remotes** — feature apps; each can be built/served on its own.
  - `encryptDecrypt` — the **Messages** page: a tab per message, each started from a
    saved setting. Type on its machine or paste a whole text. Works for any cipher
    type; the machine comes from the type's plug-in. Messages stay in this browser.
  - `settingsConfig` — the **Settings** page: create, edit, test and delete settings of any cipher type.
    The page owns the name, the summary, saving and the Test panel; the rest of the
    form comes from the type's plug-in. Unsaved work survives a reload.
- **Cipher remotes** — one plug-in per cipher type: how to edit its settings, draw
  its machine, summarize a setting and talk to its `keys` route.
  - `cipherEnigma` — every model in the catalog with its rotors, reflector (the
    UKW-D too), plugboard and Uhr; lampboard, signal path and the wartime message-key
    procedure.
  - `cipherCaesar` — the substitution map with presets, a keyword and a multiplier
    to fill it, how far the shift moves, and an Encrypt / Decrypt switch.
  - `cipherVigenere` — the variant and its key, the alphabet of a variant that
    counts along its own (with a keyword to fill it), and a machine that shows the
    key letters still to come. The Encrypt / Decrypt switch is hidden for a variant that
    works the same both ways.
- **`cipher-kit`** (`@conundrum/cipher-kit`) — the plug-in contract, the registry
  that finds plug-ins, the gateway that runs ciphers on the server, the components
  that host a plug-in, and the design tokens. Details: its
  [README](libs/cipher-kit/README.md).
- **`shared-domain`** (`@conundrum/shared-domain`) — the fields every setting has,
  `CipherApiService`, `describeApiError`, and the Elf stores behind
  `CiphersRepository` (saved settings), `MessagesRepository` (the open messages) and
  `SettingDraftRepository` (the Settings page's unsaved form).

## Architecture

### Native Federation topology

```
          host: conundrum-ui-angular.client (50700)
            initFederation('federation.manifest.json')
                  │ loadRemoteModule('<name>', './Routes')
         ┌────────┴─────────┐
         ▼                  ▼
 encryptDecrypt (50710)   settingsConfig (50720)
   remoteEntry.json         remoteEntry.json
         └────────┬─────────┘
                  │ CipherRegistry.resolve(type)
                  │   → loadRemoteModule('<remote>', './Plugin')
         ┌────────┴─────────┬────────────────────────┐
         ▼                  ▼                        ▼
 cipherEnigma (50730)     cipherCaesar (50740)     cipherVigenere (50750)
   remoteEntry.json         remoteEntry.json         remoteEntry.json

     shared singletons (one copy at runtime): @angular/*, rxjs,
     @ngneat/elf*, @conundrum/shared-domain, @conundrum/cipher-kit
```

- Each app has a `federation.config.mjs`. Page remotes expose `./Routes`, cipher
  remotes `./Plugin`. What they share is set once, in
  [federation.shared.mjs](federation.shared.mjs).
- The server decides which ciphers exist: `GET /api/v2/ciphers` lists the types
  and names each one's remote. A type whose remote can't be loaded is shown as
  "Not supported in this version"; the others keep working.
- The host reads remote locations from a **manifest**:
  `public/federation.manifest.json` for development (`http://localhost:507x0`),
  `deploy/federation.manifest.json` for production (same-origin
  `/remotes/<name>/remoteEntry.json`).
- `main.ts` runs `initFederation(...)` and only then imports `bootstrap.ts`, so
  the import map is in place before Angular loads.

### State (Elf)

`CiphersRepository` wraps a module-level Elf store with:

- `withEntities` — the cipher settings, keyed by Mongo `id`;
- `withRequestsStatus` / `withRequestsCache` (`@ngneat/elf-requests`) — load
  status for spinners/errors, and caching so `load()` only hits the API once
  (`load(true)` forces a refresh).

Because the stores and Elf are federation singletons, a setting saved in *Settings*
appears in *Messages* immediately, and choosing a message there updates the host's
"Active message". Other browser tabs hear about saved and deleted settings through a
`BroadcastChannel`.

`MessagesRepository` wraps a second store with the open messages. `WorkspaceService`
gives every browser tab its own set of them and keeps it in localStorage, so a reload
or a browser restart brings them back. The design is in
[enigma-ui-state.md](../docs/ui/enigma-ui-state.md).

### API connection

`CipherApiService` calls relative `/api/...` routes:

| Method | Route | Used for |
| --- | --- | --- |
| `GET` | `/api/ciphersettings` | list settings |
| `GET` | `/api/ciphersettings/{id}` | get one |
| `POST` | `/api/ciphersettings` | create |
| `PUT` | `/api/ciphersettings/{id}` | replace |
| `DELETE` | `/api/ciphersettings/{id}` | delete |

`CipherGateway` and `CipherRegistry` call the routes per cipher type:

| Method | Route | Used for |
| --- | --- | --- |
| `GET` | `/api/v2/ciphers` | the types, and each one's remote |
| `GET` | `/api/v2/ciphers/{type}/catalog` | a type's parts or presets (loaded once) |
| `POST` | `/api/v2/ciphers/{type}/keys` | press keys: messages and the Settings page's Test panel |

In development [src/proxy.conf.js](src/proxy.conf.js) forwards `/api` to the
.NET server (default `https://localhost:7020`, overridable via
`ASPNETCORE_HTTPS_PORT` / `ASPNETCORE_URLS`). In production the API serves the
client from the same origin.

## Getting started

Requires Node `^22.22.3 || ^24.15.0` (Angular 22).

```bash
npm ci
```

> A lockfile-less `npm install` with npm 10.9 hits an arborist bug
> (`reading 'edgesOut'`). Use `npm ci`, or `npx npm@11 install <pkg>` when
> changing dependencies.

### Run

```bash
npm start            # host on https://localhost:50700 + all remotes
npm run start:http   # the same without TLS
npx nx serve encryptDecrypt   # a single remote standalone (no /api proxy)
npx nx serve cipherEnigma     # a cipher's components with sample data (:50730)
```

`prestart` runs `aspnetcore-https.js`, which exports the ASP.NET Core dev
certificate to `.certs/` (git-ignored) for the host's `serve-original:ssl`
configuration. It exports on every start, so a renewed dev certificate is
picked up; if the browser still rejects https://localhost:50700, trust the
certificate once with `dotnet dev-certs https --trust`, then restart `npm start`
**and the browser** (close every window, or open `edge://restart`): a browser
that was already open can keep showing "Not secure". Normally the .NET server
starts the client for you via its SPA proxy (`dotnet run` in
`conundrum-ui-angular.Server`).

In VS Code, the **Web: shell + remotes** and **Full stack** launches run the
`web-ready` task first: it starts `npm start` (the `serve-web` terminal, which
keeps running, because it is the dev server), waits with
`wait-for-dev-servers.mjs` until the host and every remote answer, then opens the
browser. If you open the page yourself before that, it says "This feature is
currently unavailable"; reload it.

### Build

```bash
npx nx run-many -t build         # host → dist/conundrum-ui-angular.client/browser
npx nx build encryptDecrypt      # remote → dist/apps/encrypt-decrypt/browser
```

### Test & lint

```bash
npx nx run-many -t test          # Vitest (jsdom) via @angular/build:unit-test
npx nx test shared-domain
npx nx run-many -t lint
```

## Tooling

- **Nx 23**, **Angular 22**, **TypeScript 6**, **RxJS 7.8**, **zone.js**.
- **`@angular/build`** (esbuild + Vite dev server) and
  **`@angular-architects/native-federation`** + `es-module-shims`.
- **Vitest 4** + jsdom via `@angular/build:unit-test`.
- **`@ngneat/elf`**, `elf-entities`, `elf-requests`, `elf-persist-state`.
- **ESLint** (flat config) + **Prettier**.

## Conventions

- Standalone components everywhere, OnPush change detection (Angular 22
  default), CSS styles, modern control flow (`@for`, `@if`).
- Import shared code via `@conundrum/shared-domain` and `@conundrum/cipher-kit`,
  never deep paths into `libs/`. Lint stops the host, pages and ciphers importing
  each other.
- Anything about one cipher lives in that cipher's remote.
- New cross-cutting models, API calls, or state belong in `shared-domain` and
  must be re-exported from its `src/index.ts`.
