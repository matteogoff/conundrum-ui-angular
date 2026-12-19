# CLAUDE.md — conundrum-ui-angular.client

Guidance for working in the Angular front end. See [README.md](README.md) for the
architectural overview; this file focuses on conventions and how to add code.

## What this is

An **Nx 23 monorepo** (Angular 22, esbuild/Vite via `@angular/build`, **Native
Federation**) that is the UI for Conundrum. A **host shell** lazy-loads two
**page** remotes, and the pages load one **cipher** remote per cipher type. They
all share two libraries. It calls the
.NET API in [`conundrum-ui-angular.Server`](../conundrum-ui-angular.Server/);
cipher logic itself lives in [`Conundrum.Core`](../Conundrum.Core/) — never
reimplement it here.

## Project map

- **Host** `conundrum-ui-angular.client` — root `src/`, `project.json`,
  `federation.config.mjs`, `public/federation.manifest.json`. Standalone
  bootstrap (`src/bootstrap.ts` + `src/app/app.config.ts`). Owns navigation and
  the root router; lazy-loads remotes. Dev port **50700** (HTTPS).
- **Remote** `encryptDecrypt` — `apps/encrypt-decrypt/`. Exposes `./Routes`.
  Dev port **50710**.
- **Remote** `settingsConfig` — `apps/settings-config/`. Exposes `./Routes`.
  Dev port **50720**.
- **Cipher remotes** `cipherEnigma` (`apps/cipher-enigma/`, **50730**) and
  `cipherCaesar` (`apps/cipher-caesar/`, **50740**). Each exposes `./Plugin`:
  one `CipherPlugin` object with the type's configurator, machine view, summary,
  defaults and keys body. Everything about one cipher lives here, models included.
- **Library** `cipher-kit` (`@conundrum/cipher-kit`) — `libs/cipher-kit/`. The
  plug-in contract, `CipherRegistry`, `CipherGateway`, the two host components,
  the letter wheel, keyboard and segmented buttons, and the design tokens. See its
  [README](libs/cipher-kit/README.md).
- **Library** `shared-domain` (`@conundrum/shared-domain`) — `libs/shared-domain/`.
  `CipherSettingBase`, `CipherApiService`, `describeApiError`, and the Elf stores
  (`CiphersRepository`, `SettingDraftRepository`). Re-exported from `src/index.ts`.

**Only a cipher's own remote knows that cipher.** The host, the pages and both
libraries see a `type` string and a `CipherSettingBase`; they get the rest from
`CipherRegistry.resolve(type)` or by rendering `<cipher-configurator-host>` /
`<cipher-machine-host>`. Don't write `if (type === 'Enigma')` outside
`apps/cipher-enigma`.

## Build targets (per app `project.json`)

- `esbuild` — the real `@angular/build:application` build.
- `build` — `@angular-architects/native-federation:build` wrapping `esbuild`;
  emits `remoteEntry.json` + shared bundles into `dist/.../browser`.
- `serve-original` — `@angular/build:dev-server` (Vite). Port, proxy and the
  host's `ssl` configuration live here.
- `serve` — native-federation wrapper around `serve-original`. The host's `serve`
  depends on every remote's `serve`, so `nx serve conundrum-ui-angular.client`
  starts them all.
- `test` — `@angular/build:unit-test` with the **Vitest** runner (jsdom).
  `buildTarget` must point at an `esbuild` target, never the federation-wrapped
  `build`. The libraries borrow an app's: `shared-domain` uses
  `encryptDecrypt:esbuild:development`, `cipher-kit` uses
  `settingsConfig:esbuild:development`.

## Native Federation rules (read before editing)

- **Remote names are wired in three places** — keep them in sync:
  1. each remote's `federation.config.mjs` (`name` + `exposes`),
  2. the host's `public/federation.manifest.json` (dev URLs) and
     `deploy/federation.manifest.json` (production, same-origin `/remotes/...`),
  3. for a page, `loadRemoteModule('<name>', './Routes')` in
     `src/app/app.routes.ts`; for a cipher, the `remote` name the server gives
     its type (`AddCipher`, listed by `GET /api/v2/ciphers`).
- **Never add a remote to `tsconfig.base.json` paths.** esbuild would bundle the
  remote into the host and federation would silently do nothing. Only workspace
  *libraries* belong there.
- **Keep the `main.ts` → `bootstrap.ts` indirection.** `initFederation(...)` must
  finish (import map loaded) before Angular is imported. New bootstrap logic goes
  in `bootstrap.ts`.
- **Shared singletons:** every `federation.config.mjs` calls `federationConfig()`
  from `federation.shared.mjs`, which shares all packages and both workspace
  libraries as singletons. Don't give an app its own list: a remote with its own
  copy of `cipher-kit` or `shared-domain` gets an empty registry or store, with
  no error. `ignoreUnusedDeps` is on, so a package is only shared by an app that
  imports it — the host imports `CiphersRepository` and `provideCipherKit`, so it
  publishes both libraries.
- **`loadRemoteModule` reaches `cipher-kit` through DI**
  (`provideCipherKit({ loadRemoteModule })` in the app config). The federation
  runtime keeps its state per copy, so the library mustn't import its own.
- A page remote exposes its feature through `remote-entry/entry.routes.ts`
  (`export const remoteRoutes`); the host loads exactly that and falls back to
  `RemoteUnavailableComponent` if the remote is down.
- A cipher whose remote can't be loaded becomes **unsupported**: its settings are
  listed but can't be edited, and everything else keeps working.

## Sign-in (Entra ID / MSAL)

- **Host only.** `@azure/msal-angular` is configured in the host's
  `src/app/app.config.ts` from `src/app/auth.config.ts`, which reads the ids
  from `src/app/auth.settings.ts` (SPA client id, `common` authority, API scope
  — none secret). That file keeps placeholders the Dockerfile fills in per
  environment; development builds (`npm start`, tests) swap in
  `auth.settings.development.ts`, which holds the local dev registrations
  (`infra/stacks/local`, redirect `https://localhost:50700/redirect`). Remotes load as lazy routes inside the
  host, so their `CipherApiService` calls go through the host's `HttpClient` and
  `MsalInterceptor`, which adds a token to every `/api/*` call. Don't import MSAL
  in a remote or in `shared-domain`.
- **`MsalGuard`** protects both feature routes, so the first visit redirects to
  Microsoft sign-in. `AppComponent` completes redirects
  (`handleRedirectObservable`), sets the active account and offers Sign out.
- **`/redirect`** is the sign-in return URI. `bootstrap.ts` bootstraps only
  `RedirectComponent` (MSAL's redirect bridge) there, never the app. Register
  `<origin>/redirect` in the SPA app registration for every origin you run on.
- Remotes served standalone have no sign-in and no `/api` proxy. The cipher
  remotes don't need either: standalone, they show a preview with sample data.

## Conventions

- **Components are standalone** everywhere (host included) with `imports: [...]`,
  and use Angular 22's default **OnPush** change detection — the lint rule
  `prefer-on-push-component-change-detection` rejects opting out. Keep async
  state in signals so OnPush re-renders.
- **Templates:** modern control flow — `@for (x of xs; track x.id)`, `@if (...)`.
- **Styles:** CSS, not SCSS. Use the tokens in `libs/cipher-kit/styles/theme.css`
  (`var(--panel)`, `var(--muted)`…), not literal colours. That file also styles
  the bare elements and is listed in every project's `styles`.
- **Selector prefixes:** `app` for the host and pages, `cipher` for cipher-kit,
  `enigma` / `caesar` for the cipher remotes.
- **State:** local UI state in `signal(...)`; cross-app state goes through the Elf
  stores in `shared-domain`: `CiphersRepository` (saved settings, kept in step
  across browser tabs; not persisted), `MessagesRepository` (the open messages) and
  `SettingDraftRepository` (the Settings page's unsaved form, in sessionStorage).
  Design: [enigma-ui-state.md](../docs/ui/enigma-ui-state.md).
- **Messages:** start or re-key one through `MessageStarter` in `cipher-kit`, never
  `MessagesRepository.open` directly: the start state comes from the plug-in. Send
  letters with `MessagesRepository.type`; only the Messages page's `KeyQueue` talks to
  the server about them. Keep `key`, states, traces and `procedure` opaque outside the
  plug-in. `WorkspaceService` saves messages to localStorage per browser tab and
  account; the host opens it after sign-in. If the saved shape changes, raise its
  `VERSION`: older workspaces are then deleted, unless you convert them.
- **Enigma parts:** change a setting's model, reflector or rotors through
  `models/machine-parts.ts` in `apps/cipher-enigma`, which keeps it valid and leaves
  out the wirings; the server takes those from the model and refuses stale ones.
- **HTTP:** never call `HttpClient` from a feature — add a method on
  `CipherApiService` (and usually on `CiphersRepository`). Running a cipher goes
  through `CipherRunner` (or `CipherGateway`, inside a plug-in). The API base is the
  relative `/api`. Show server validation messages via `describeApiError`.
- **Imports:** use the `@conundrum/shared-domain` and `@conundrum/cipher-kit`
  aliases; never deep-import into `libs/*/src/...`.
- **Boundaries:** every project has a `type:` tag (`host`, `page`, `cipher`,
  `lib`) and lint lets each of them import only `type:lib` projects.

## How to add code

### A feature/page inside an existing remote
Add a component under `apps/<remote>/src/app/` and route to it from that remote's
`remote-entry/entry.routes.ts`. No host changes needed.

### A new cipher type
1. On the server, add the type; its `AddCipher` call names the remote (see
   [its CLAUDE.md](../conundrum-ui-angular.Server/CLAUDE.md)).
2. Copy `apps/cipher-caesar/`, the smaller plug-in. Give it a unique project
   name (the `remote` from step 1), port and selector prefix, keep the tag
   `type:cipher`, and export your `CipherPlugin` from `src/app/plugin.ts`.
3. Wire it up as a remote: steps 2 and 3 below, without the route and nav entry,
   plus a serve task and launch entry in `/.vscode`.

The host, the pages and the libraries don't change.

### A new page remote (micro-frontend)
1. Copy `apps/encrypt-decrypt/` as a template (project.json targets,
   `federation.config.mjs`, `tsconfig.federation.json`, `src/main.ts` calling
   `initFederation({})`, `src/bootstrap.ts`). Give it a unique `name` and port.
2. Add it to both federation manifests, add a lazy route with
   `loadRemoteRoutes('<name>')` in `src/app/app.routes.ts`, add a nav entry in
   `AppComponent.pageLinks`, and add it to the host `serve` target's `dependsOn`.
3. Add it to the build list in the server `Dockerfile`, with its
   `dist/.../browser` copy step.

### Shared models / API calls / state
Put them in `libs/shared-domain/src/lib/{models,services,state}` and re-export
from `libs/shared-domain/src/index.ts`. A cipher's own models go in its remote.
Models that mirror the API must match the server's DTO JSON (camelCase; C# `char`
→ one-character string; plugboard → `string[]` of pairs).

## Commands

```bash
npm ci                          # use the lockfile (see note below)
npm start                       # host (HTTPS :50700) + all remotes, proxied /api
npm run start:http              # same over HTTP
npx nx serve encryptDecrypt     # one remote standalone (:50710; no /api proxy)
npx nx serve cipherEnigma       # a cipher's components with sample data (:50730)
npx nx run-many -t build        # all apps (native federation)
npx nx run-many -t test         # Vitest, all projects
npx nx test shared-domain       # one project
npx nx run-many -t lint         # ESLint
```

- **VS Code tasks set `NX_TUI=false`.** In a VS Code terminal Nx draws a
  full-screen UI, which hides the output lines a background task's problem
  matcher waits for. Keep it on any new serve task. Browser launches wait for
  `web-ready` (`wait-for-dev-servers.mjs`), not for `serve-web`.

> **Windows:** start from a path with a capital drive letter (`C:\src\…`). From
> `c:\src\…` Vitest loads itself twice and every test file fails with "Vitest
> failed to find the runner".

> **npm note:** a lockfile-less `npm install` with npm 10.9 crashes in arborist
> (`Cannot read properties of null (reading 'edgesOut')`) on Vite's optional
> peers. `npm ci` is fine; to change dependencies use `npx npm@11 install ...`.
> Angular 22 requires Node `^22.22.3 || ^24.15.0`.

> **Overrides:** `overrides` in `package.json` replaces the vulnerable
> `minimatch`, `semver` and `undici` that Nx 23 pins. Remove them when moving to
> an Nx version that ships the fixes (24.1.1 or later).

## Don'ts

- Don't add cipher/encryption logic to the client, cipher remotes included — it
  belongs in `Conundrum.Core` behind the API.
- Don't bypass the proxy with absolute API URLs.
- Don't point a `test` target at the federation `build` target.
- Don't rename a remote without updating its config, both manifests, the host
  route (or, for a cipher, the server's `AddCipher` call), the host
  `serve.dependsOn`, and the Dockerfile.
