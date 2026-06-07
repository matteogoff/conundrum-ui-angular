# CLAUDE.md — conundrum-ui-angular.client

Guidance for working in the Angular front end. See [README.md](README.md) for the
architectural overview; this file focuses on conventions and how to add code.

## What this is

An **Nx 20.7 monorepo** (Angular 19, Webpack Module Federation) that is the UI for
Conundrum. A **host shell** lazy-loads two **remote** micro-frontends, and all of
them share a domain library. It calls the .NET API in
[`conundrum-ui-angular.Server`](../conundrum-ui-angular.Server/); cipher logic
itself lives in [`Conundrum.Core`](../Conundrum.Core/) — never reimplement it here.

## Project map

- **Host** `conundrum-ui-angular.client` — root `src/`, `project.json`,
  `module-federation.config.ts`. NgModule-based (`AppModule`). Owns navigation
  and the root router; lazy-loads remotes. Dev port **50700**.
- **Remote** `encryptDecrypt` — `apps/encrypt-decrypt/`. Standalone components.
  Exposes `./Routes`. Dev port **50710**.
- **Remote** `settingsConfig` — `apps/settings-config/`. Standalone components.
  Exposes `./Routes`.
- **Library** `shared-domain` (`@conundrum/shared-domain`) — `libs/shared-domain/`.
  Models, `CipherApiService`, Elf store. Re-exported from `src/index.ts`.

## Module Federation rules (read before editing)

- **Remote names are wired in three places** — keep them in sync:
  1. the host's `module-federation.config.ts` (`remotes: ['encryptDecrypt',
     'settingsConfig']`),
  2. the lazy `import('<remote>/Routes')` in
     `src/app/app-routing.module.ts`,
  3. each remote's own `module-federation.config.ts` (`name` + `exposes`).
- **TypeScript can't see federated modules at build time.** Any remote consumed
  by the host needs a declaration in `src/remotes.d.ts` *and* a path entry in
  `tsconfig.base.json`.
- **Don't touch the `main.ts` → `bootstrap.ts` indirection.** The
  `import('./bootstrap')` boundary is required by Module Federation for shared
  dependency negotiation. New bootstrap logic goes in `bootstrap.ts`.
- A remote exposes a feature through its `remote-entry/entry.routes.ts`
  (`export const remoteRoutes`); the host imports exactly that.

## Conventions

- **Component style:** host components are **non-standalone** (declared in
  `AppModule`, per the host `project.json` schematics defaults). Remote
  components are **standalone** with `imports: [...]`. Match the project you're
  in.
- **Templates:** use modern control flow — `@for (x of xs; track x.id)`,
  `@if (...)` — as in `app.component.html` and the remote entry components.
- **Styles:** CSS (the Nx generator default), not SCSS.
- **State/signals:** components use Angular signals (`signal(...)`) for local
  state; cross-remote shared state goes through the Elf store in
  `shared-domain`.
- **HTTP:** never call `HttpClient` directly from a feature — add/extend a method
  on `CipherApiService` so request shapes stay centralized. The API base is the
  relative `/api` (do not hard-code origins).
- **Imports:** use the `@conundrum/shared-domain` alias; never deep-import into
  `libs/shared-domain/src/...`.

## How to add code

### A feature/page inside an existing remote
Add a component under `apps/<remote>/src/app/` and route to it from that remote's
`remote-entry/entry.routes.ts`. No host changes needed — the host loads the
remote's `./Routes` as a whole.

### A new remote (micro-frontend)
1. Generate it (Nx): `npx nx g @nx/angular:host`/`remote` or the
   `@nx/module-federation` generators, mirroring `apps/encrypt-decrypt/`.
2. Give it a `module-federation.config.ts` with a unique `name` and
   `exposes: { './Routes': '.../entry.routes.ts' }`.
3. Register it in the host: add the name to the host
   `module-federation.config.ts` `remotes`, add a lazy route in
   `src/app/app-routing.module.ts`, add a `declare module '<name>/Routes'` to
   `src/remotes.d.ts`, and a path alias in `tsconfig.base.json`.
4. Add a nav entry in `AppComponent.pageLinks`.

### Shared models / API calls / state
Put them in `libs/shared-domain/src/lib/{models,services,state}` and re-export
from `libs/shared-domain/src/index.ts`. Models that mirror the API must match the
JSON shape the .NET server emits (see the notes in `enigma.models.ts` about C#
`char` → single-character string and `Dictionary<char,char>` → object).

## Commands

```bash
npm install
npm start                       # host HTTPS dev server (SPA-proxy aware), port 50700
npx nx serve                    # host + remotes via module-federation-dev-server
npx nx build [project]          # build (host default = production)
npx nx run-many -t build|test   # all projects
npx nx test                     # host tests = Karma/Jasmine
npx nx test encryptDecrypt      # remotes + shared-domain = Jest
npx nx lint <project>           # ESLint
npx nx graph                    # inspect the project/MF dependency graph
```

> Test runner differs by project: **host = Karma/Jasmine**, **remotes &
> `shared-domain` = Jest**. Don't assume one config covers all.

## Don'ts

- Don't add cipher/encryption logic to the client — it belongs in
  `Conundrum.Core` behind the API.
- Don't bypass the proxy with absolute API URLs.
- Don't rename a remote without updating all three federation touch-points plus
  `remotes.d.ts` and `tsconfig.base.json`.
