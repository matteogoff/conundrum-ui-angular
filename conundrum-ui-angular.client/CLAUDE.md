# CLAUDE.md — conundrum-ui-angular.client

Guidance for working in the Angular front end. See [README.md](README.md) for the
architectural overview; this file focuses on conventions and how to add code.

## What this is

An **Nx 23 monorepo** (Angular 22, esbuild/Vite via `@angular/build`, **Native
Federation**) that is the UI for Conundrum. A **host shell** lazy-loads two
**remote** micro-frontends, and all of them share a domain library. It calls the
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
- **Library** `shared-domain` (`@conundrum/shared-domain`) — `libs/shared-domain/`.
  Models, `CipherApiService`, `describeApiError`, and the Elf store
  (`CiphersRepository`). Re-exported from `src/index.ts`.

## Build targets (per app `project.json`)

- `esbuild` — the real `@angular/build:application` build.
- `build` — `@angular-architects/native-federation:build` wrapping `esbuild`;
  emits `remoteEntry.json` + shared bundles into `dist/.../browser`.
- `serve-original` — `@angular/build:dev-server` (Vite). Port, proxy and the
  host's `ssl` configuration live here.
- `serve` — native-federation wrapper around `serve-original`. The host's `serve`
  depends on both remotes' `serve`, so `nx serve conundrum-ui-angular.client`
  starts all three.
- `test` — `@angular/build:unit-test` with the **Vitest** runner (jsdom).
  `buildTarget` must point at an `esbuild` target, never the federation-wrapped
  `build`. `shared-domain` borrows `encryptDecrypt:esbuild:development`.

## Native Federation rules (read before editing)

- **Remote names are wired in three places** — keep them in sync:
  1. each remote's `federation.config.mjs` (`name` + `exposes`),
  2. the host's `public/federation.manifest.json` (dev URLs) and
     `deploy/federation.manifest.json` (production, same-origin `/remotes/...`),
  3. `loadRemoteModule('<name>', './Routes')` in `src/app/app.routes.ts`.
- **Never add a remote to `tsconfig.base.json` paths.** esbuild would bundle the
  remote into the host and federation would silently do nothing. Only workspace
  *libraries* belong there.
- **Keep the `main.ts` → `bootstrap.ts` indirection.** `initFederation(...)` must
  finish (import map loaded) before Angular is imported. New bootstrap logic goes
  in `bootstrap.ts`.
- **Shared singletons:** `shareAll({ singleton: true, strictVersion: true })` plus
  `sharedMappings: ['@conundrum/shared-domain']` in every `federation.config.mjs`.
  `ignoreUnusedDeps` is on, so a package is only shared by an app that imports
  it — the host imports `CiphersRepository` so it publishes the store. Keep the
  three configs' `shared`/`sharedMappings` identical.
- A remote exposes a feature through `remote-entry/entry.routes.ts`
  (`export const remoteRoutes`); the host loads exactly that and falls back to
  `RemoteUnavailableComponent` if the remote is down.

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
- Remotes served standalone (:50710/:50720) have no sign-in and no `/api` proxy.

## Conventions

- **Components are standalone** everywhere (host included) with `imports: [...]`,
  and use Angular 22's default **OnPush** change detection — the lint rule
  `prefer-on-push-component-change-detection` rejects opting out. Keep async
  state in signals so OnPush re-renders.
- **Templates:** modern control flow — `@for (x of xs; track x.id)`, `@if (...)`.
- **Styles:** CSS, not SCSS.
- **State:** local UI state in `signal(...)`; cross-app state goes through the Elf
  store in `shared-domain` (`CiphersRepository`: entities + active id + request
  status/cache; only `activeId` is persisted to localStorage).
- **HTTP:** never call `HttpClient` from a feature — add a method on
  `CipherApiService` (and usually on `CiphersRepository`). The API base is the
  relative `/api`. Show server validation messages via `describeApiError`.
- **Imports:** use the `@conundrum/shared-domain` alias; never deep-import into
  `libs/shared-domain/src/...`.

## How to add code

### A feature/page inside an existing remote
Add a component under `apps/<remote>/src/app/` and route to it from that remote's
`remote-entry/entry.routes.ts`. No host changes needed.

### A new remote (micro-frontend)
1. Copy `apps/encrypt-decrypt/` as a template (project.json targets,
   `federation.config.mjs`, `tsconfig.federation.json`, `src/main.ts` calling
   `initFederation({})`, `src/bootstrap.ts`). Give it a unique `name` and port.
2. Add it to both federation manifests, add a lazy route with
   `loadRemoteRoutes('<name>')` in `src/app/app.routes.ts`, add a nav entry in
   `AppComponent.pageLinks`, and add it to the host `serve` target's `dependsOn`.
3. Add its `dist/.../browser` copy step to the server `Dockerfile`.

### Shared models / API calls / state
Put them in `libs/shared-domain/src/lib/{models,services,state}` and re-export
from `libs/shared-domain/src/index.ts`. Models that mirror the API must match the
server's `CipherSettingDto` JSON (camelCase; C# `char` → one-character string;
plugboard → `string[]` of pairs).

## Commands

```bash
npm ci                          # use the lockfile (see note below)
npm start                       # host (HTTPS :50700) + both remotes, proxied /api
npm run start:http              # same over HTTP
npx nx serve encryptDecrypt     # one remote standalone (:50710; no /api proxy)
npx nx run-many -t build        # all apps (native federation)
npx nx run-many -t test         # Vitest, all projects
npx nx test shared-domain       # one project
npx nx run-many -t lint         # ESLint
```

> **npm note:** a lockfile-less `npm install` with npm 10.9 crashes in arborist
> (`Cannot read properties of null (reading 'edgesOut')`) on Vite's optional
> peers. `npm ci` is fine; to change dependencies use `npx npm@11 install ...`.
> Angular 22 requires Node `^22.22.3 || ^24.15.0`.

## Don'ts

- Don't add cipher/encryption logic to the client — it belongs in
  `Conundrum.Core` behind the API.
- Don't bypass the proxy with absolute API URLs.
- Don't point a `test` target at the federation `build` target.
- Don't rename a remote without updating its config, both manifests, the host
  route, the host `serve.dependsOn`, and the Dockerfile.
