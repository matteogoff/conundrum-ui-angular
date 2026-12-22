# CLAUDE.md — conundrum-ui-angular.client

Guidance for working in the Angular front end. See [README.md](README.md) for the
architectural overview; this file focuses on rules, conventions and how to add
code.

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
  bootstrap (`src/bootstrap.ts` + `src/app/app.config.ts`). Owns sign-in,
  navigation and the root router; lazy-loads remotes. Dev port **50700** (HTTPS).
- **Page remote** `encryptDecrypt` — `apps/encrypt-decrypt/`, the **Messages**
  page (tabs, tape, `KeyQueue`, Paste mode). Exposes `./Routes`. Dev port
  **50710**.
- **Page remote** `settingsConfig` — `apps/settings-config/`, the **Settings**
  page (saved settings, configurator, Test panel). Exposes `./Routes`. Dev port
  **50720**.
- **Cipher remotes** `cipherEnigma` (`apps/cipher-enigma/`, **50730**),
  `cipherCaesar` (`apps/cipher-caesar/`, **50740**) and `cipherVigenere`
  (`apps/cipher-vigenere/`, **50750**). Each exposes `./Plugin`:
  one `CipherPlugin` object with the type's configurator, machine view, summary,
  defaults, start state and keys body. Everything about one cipher lives here,
  models included.
- **Library** `cipher-kit` (`@conundrum/cipher-kit`) — `libs/cipher-kit/`. The
  plug-in contract, `CipherRegistry`, `CipherGateway` / `HttpCipherGateway`,
  `CipherRunner`, `MessageStarter`, the two host components, the letter wheel,
  keyboard and segmented buttons, the collapsible form section and the About
  panel (D-10, D-11), and the design tokens. See its
  [README](libs/cipher-kit/README.md).
- **Library** `shared-domain` (`@conundrum/shared-domain`) — `libs/shared-domain/`.
  `CipherSettingBase`, the `Message` model, `CipherApiService`,
  `describeApiError` and `DescribedError`, and the Elf stores behind `CiphersRepository`,
  `MessagesRepository`, `SettingDraftRepository` and `WorkspaceService`.
  Re-exported from `src/index.ts`.

## Architecture rules

The cross-layer rules `X-1` to `X-10` are in the [root guide](../CLAUDE.md).
These add to them; the sections below have the detail behind several. The ids
are stable: cite them and never renumber. A new rule takes the next id and
goes at the end of the section it belongs to, so `U-28` onwards follow `U-18`
under Structure.

### Structure

- **U-1 Micro-frontends.** The host lazy-loads page remotes by name, and a
  remote that fails to load is replaced by a fallback. *Violation:* a page
  imported statically by the host; a remote in `tsconfig.base.json` paths.
- **U-2 Only a cipher's own remote knows that cipher.** The host, the pages and
  both libraries see a `type` string and a `CipherSettingBase`; they get the
  rest from `CipherRegistry.resolve(type)` or by rendering
  `<cipher-configurator-host>` / `<cipher-machine-host>`. *Violation:*
  `if (type === 'Enigma')` outside `apps/cipher-enigma`; a cipher's model in a
  library; a page importing a cipher remote.
- **U-3 Opaque cipher data.** Outside the plug-in, a setting or a message's
  key is a `CipherSettingBase`, and only its base fields are read. States,
  traces, catalogs, keys bodies and `procedure` are `unknown`. *Violation:* a
  page or store reading inside a state or trace, or casting a key to a
  cipher's own model.
- **U-4 No cipher maths** (X-2), cipher remotes included. `CipherGateway`
  stays abstract so a browser engine could sit behind it one day; until then
  every transformation is a server call. A configurator may fill a form field
  with a key the user could have typed, such as a shuffled or keyword alphabet
  (D-7). The setting stores the result and Core validates it. Anything that
  turns message text into other text is a server call.
- **U-5 Federation singletons.** Every `federation.config.mjs` calls
  `federationConfig()` from `federation.shared.mjs`, and `loadRemoteModule`
  reaches `cipher-kit` through DI. *Violation:* an app with its own share
  list; `cipher-kit` importing the federation runtime.
- **U-6 Bootstrap indirection.** `main.ts` runs `initFederation` and only then
  imports `bootstrap.ts`. *Violation:* Angular imported in `main.ts`.
- **U-7 Store and facade.** The Elf stores live in `shared-domain`, and
  components reach them only through the repositories, which expose signals.
  Saved settings follow the server's answer, never the user's input.
  *Violation:* a component importing a store; an optimistic update of saved
  settings.
- **U-8 One way to the server.** Exactly three classes inject `HttpClient`:
  `CipherApiService` (settings CRUD), `HttpCipherGateway` (catalog and keys)
  and `CipherRegistry` (the type list). A feature calls `CipherApiService`
  (usually through `CiphersRepository`) or `CipherRunner`; a plug-in may call
  `CipherGateway`. The base is the relative `/api`. *Violation:* `HttpClient`
  anywhere else; an absolute API URL.
- **U-9 Sign-in in the host only.** *Violation:* an `@azure/msal-*` import in
  a remote or a library.
- **U-10 Message lifecycle.** Start or re-key a message through
  `MessageStarter`, and send its letters with `MessagesRepository.type`.
  `KeyQueue` is the only code that sends a message's letters to the server,
  one request in flight per message. Paste mode and the Settings Test panel
  run text through `CipherRunner` and never change a message. A plug-in may
  call `CipherGateway` for its own procedure (Enigma's message-key helper).
  *Violation:* `MessagesRepository.open` called from a page; a second sender
  for a message's letters.
- **U-11 Versioned local persistence.** `WorkspaceService` saves messages to
  localStorage per browser tab and account, and `SettingDraftRepository` keeps
  the unsaved Settings form in sessionStorage. A changed saved shape raises
  `VERSION` in `workspace.service.ts`. An optional field whose absence keeps
  the old meaning doesn't, as with Caesar's `step`: a raise would discard
  everyone's open messages. *Violation:* browser storage used
  anywhere else (MSAL's own cache aside); a changed `Message` shape, or a
  changed plug-in state, trace or procedure shape, with the same `VERSION`,
  unless it only adds such a field.
- **U-12 Container and presentational.** A page and its own components fetch,
  hold state and decide. Plug-in parts and `cipher-kit` components take signal
  inputs and emit events; the one service a plug-in part may inject is
  `CipherGateway` (U-10). *Violation:* a plug-in part or `cipher-kit`
  component injecting a repository; a store or repository passed as an input.
- **U-13 Standalone, OnPush, signals.** Standalone components, the default
  OnPush, async state in signals, built-in control flow (`@if`, `@for` with
  `track`). *Violation:* `standalone: false`, `ChangeDetectionStrategy.Default`,
  `*ngIf`.
- **U-14 Design tokens.** CSS, not SCSS. Colours come from the tokens in
  `libs/cipher-kit/styles/theme.css` (`var(--panel)`, `var(--muted)`…); the
  only literals are `transparent`, `currentColor` and `inherit`. A palette of
  data colours is a set of tokens in that file. *Violation:* a literal colour
  in a component style; a UI library dependency.
- **U-15 Tagged boundaries.** Every project has a `type:` tag (`host`, `page`,
  `cipher`, `lib`) and imports only `type:lib` projects, through the
  `@conundrum/*` aliases. *Violation:* a deep import into `libs/*/src/...`; a
  relative import across projects.
- **U-16 Library direction.** `cipher-kit` may import `shared-domain`, never
  the reverse. Lint doesn't check this one.
- **U-17 The plug-in contract is a breaking surface.** A change to
  `CipherPlugin` or its component interfaces updates every cipher remote and
  the made-up plug-ins in the specs in the same change.
- **U-18 Specs use a made-up cipher.** Host, page and library specs never
  import a real cipher remote, and they register made-up plug-ins. A real
  type name in test data (`type: 'Enigma'`) is tolerated; new specs use a
  made-up one.
- **U-28 Stores are exported for specs.** The index of `shared-domain` exports
  the Elf stores (`ciphersStore`, `workspaceStore`, `settingDraftStore`) so
  that a spec can reset and seed them. `uniqueTitle` and `removeMessage`,
  which work on the store directly, come out through the same `export *` and
  are for the library alone. Everything else goes through the repositories
  (U-7). *Violation:* a file outside `libs/shared-domain` that imports a
  store and isn't a spec, or that imports either helper.
- **U-29 One alphabet until a cipher needs another.** Pages and libraries may
  assume upper-case A–Z and five-letter groups, in the places that do today:
  `ALPHABET` and the letter wheel in `cipher-kit`, the upper-casing in Paste
  mode and the Test panel, and `inGroups` on the tape. The keyboard's rows
  come from the plug-in and the extra keys from the setting's
  `bypassCharacters`. Which characters a machine accepts stays the server's
  answer (X-2). When a cipher needs another alphabet or tape format, it comes
  from the plug-in (U-17). *Violation:* an alphabet or tape format chosen by
  a type check (U-2); a page or `shared-domain` dropping typed text because
  it isn't A–Z; a new A–Z literal in a page or `shared-domain`.
- **U-30 A server limit is named once.** A limit the server enforces and the
  client plans around is one named constant, with a comment that names the
  server's constant. Today there is one: `MAX_KEYS` in `cipher-runner.ts`
  copies `CipherKeysRequest.MaxInput`, and every sender goes through
  `CipherRunner.press`. A limit that belongs to the transport is
  `CipherGateway`'s to state (U-4). The client still shows the server's
  refusal (U-20). *Violation:* a server limit as a bare number; a second
  copy; a limit changed on one side only.

### Experience

- **U-19 Explicit states.** Every screen has loading, empty, error and success
  views, and buttons are disabled while a request runs. Results use
  `role="status"` and errors `role="alert"`. *Violation:* an `@if` on data
  that lacks a loading branch or an error branch; a double-submit path.
- **U-20 Plain-language errors.** Problem details become one sentence through
  `describeApiError`, with a fallback per action. A failure the client finds
  itself, and can put in words for the user, is thrown as a `DescribedError`;
  any other error gets the fallback. *Violation:* a status code, a raw error
  object, or the message of an `Error` that isn't a `DescribedError`, in a
  template.
- **U-21 Graceful degradation.** A page remote that can't load shows "This
  feature is currently unavailable". A cipher whose remote can't load is
  listed as "Not supported in this version": it can't be edited, it can be
  deleted, and everything else keeps working. *Violation:* a load failure
  that blanks the page or hides the setting.
- **U-22 Settings first, then messages.** Only the Settings page creates or
  changes a setting, and its Test panel never creates a message. A message
  starts from a saved setting and keeps its own frozen copy. *Violation:* a
  key edit on the Messages page; a message that reads the live setting.
- **U-23 Start state, then locked.** A message's start state changes only
  before its first letter. `isLocked` derives it from the tape and the
  letters still pending; it is never stored. `MessagesRepository.setStart`
  and the host component refuse a change while it is set, and the plug-in
  disables its controls. Re-keying is the one way to replace the start state
  of a message that has letters. *Violation:* a stored `locked` flag; any
  other path that changes the start state of a locked message.
- **U-24 Nothing is lost, nothing leaves the device.** The unsaved Settings
  form survives a reload, and open messages survive closing the browser. No
  message text is stored on the server. New persisted state fits the
  persistence budget in [enigma-ui-state.md](../docs/ui/enigma-ui-state.md).
- **U-25 Tabs don't fight.** Each browser tab holds a `navigator.locks` lock
  on its own workspace. Changes to saved settings reach other tabs over
  `BroadcastChannel('conundrum')` and raise a re-key notice. *Violation:*
  message state shared between tabs; a silent re-key.
- **U-26 Keyboard and screen reader.** Every pointer interaction has a
  keyboard path; clicks land only on native controls (buttons, links,
  `summary`); wheels are spinbuttons; the tape speaks through an `aria-live`
  region. *Violation:* a drag-only control; a clickable `div`.
- **U-27 Phones and motion.** Layouts fall to one column under 760 px, and
  motion honours `prefers-reduced-motion` (`theme.css` switches it off).
  *Violation:* a fixed width that breaks under 760 px; an animation that
  ignores the setting.

### Documented exceptions

Accepted:

- The Enigma remote keeps the Zählwerk key counter itself, and shows it on
  the models with cog-wheel stepping (U-4). The server has no use for the
  count; see phase 5 of the [UI plan](../docs/ui/enigma-ui-plan.md).

Gaps to fix, not to copy:

- `plugboard.component.ts` in `apps/cipher-enigma` holds its 13 cable colours
  and two `#000` as literals (U-14). They become tokens in `theme.css`.
- The host's `src/` is linted with the root config only, which has no Angular
  or template rules, so nothing checks U-13 there. The remotes and libraries
  have `flat/angular` and `flat/angular-template`.
- `MAX_KEYS` in `cipher-runner.ts` doesn't name the server's
  `CipherKeysRequest.MaxInput`, and it sits in `CipherRunner`, above the
  `CipherGateway` seam (U-30). The gateway can't split a request, because the
  plug-in builds the body, so the fix is for the gateway to state the limit.

### Planned direction

Not rules yet, so don't flag their absence.

- Lint restrictions for U-8, U-9, U-11, U-16 and U-28, and Angular lint for
  the host.
- A TypeScript engine in the browser is on hold (U-4); the `CipherGateway`
  seam stays so one can be added behind it.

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

## Native Federation (read before editing)

- **Remote names are wired in three places** — keep them in sync:
  1. each remote's `federation.config.mjs` (`name` + `exposes`),
  2. the host's `public/federation.manifest.json` (dev URLs) and
     `deploy/federation.manifest.json` (production, same-origin `/remotes/...`),
  3. for a page, `loadRemoteRoutes('<name>')` in
     `src/app/app.routes.ts`; for a cipher, the `remote` name the server gives
     its type (`AddCipher`, listed by `GET /api/v2/ciphers`).

  A rename also touches the host's `serve.dependsOn` and the server's
  `Dockerfile`.
- **Never add a remote to `tsconfig.base.json` paths.** esbuild would bundle the
  remote into the host and federation would silently do nothing. Only workspace
  *libraries* belong there.
- **Keep the `main.ts` → `bootstrap.ts` indirection** (U-6). `initFederation(...)`
  must finish (import map loaded) before Angular is imported. New bootstrap
  logic goes in `bootstrap.ts`.
- **Shared singletons** (U-5): `federationConfig()` shares all packages and both
  workspace libraries as singletons. A remote with its own copy of `cipher-kit`
  or `shared-domain` gets an empty registry or store, with no error.
  `ignoreUnusedDeps` is on, so a package is only shared by an app that imports
  it — the host imports from both libraries (`WorkspaceService` and the
  repositories; `provideCipherKit`), so it publishes both.
- **`loadRemoteModule` reaches `cipher-kit` through DI**
  (`provideCipherKit({ loadRemoteModule })` in the app config). The federation
  runtime keeps its state per copy, so the library mustn't import its own. The
  host's routes inject the same loader (`REMOTE_MODULE_LOADER`), which is how
  `app.routes.spec.ts` stands in a remote that is down.
- A page remote exposes its feature through `remote-entry/entry.routes.ts`
  (`export const remoteRoutes`); the host loads exactly that and falls back to
  `RemoteUnavailableComponent` if the remote is down.

## Sign-in (Entra ID / MSAL)

- **Host only** (U-9). `@azure/msal-angular` is configured in the host's
  `src/app/app.config.ts` from `src/app/auth.config.ts`, which reads the ids
  from `src/app/auth.settings.ts` (SPA client id, `common` authority, API scope
  — none secret). That file keeps placeholders the Dockerfile fills in per
  environment; development builds (`npm start`, tests) swap in
  `auth.settings.development.ts`, which holds the local dev registrations
  (`infra/stacks/local`, redirect `https://localhost:50700/redirect`). Remotes load as lazy routes inside the
  host, so their calls go through the host's `HttpClient` and
  `MsalInterceptor`, which adds a token to every `/api/*` call.
- **`MsalGuard`** protects both feature routes, so the first visit redirects to
  Microsoft sign-in. `AppComponent` completes redirects
  (`handleRedirectObservable`), sets the active account and offers Sign out.
- **`/redirect`** is the sign-in return URI. `bootstrap.ts` bootstraps only
  `RedirectComponent` (MSAL's redirect bridge) there, never the app. Register
  `<origin>/redirect` in the SPA app registration for every origin you run on.
- Remotes served standalone have no sign-in and no `/api` proxy. The cipher
  remotes don't need either: standalone, they show a preview with sample data.

## Conventions

- **Components** keep their template and styles inline (the host's
  `AppComponent` aside), set ARIA through `host` metadata, and end long-lived
  subscriptions with `takeUntilDestroyed`. Lint
  (`prefer-on-push-component-change-detection`) rejects opting out of OnPush in
  the remotes and libraries.
- **Styles:** `theme.css` also styles the bare elements and is listed in every
  project's `styles`.
- **Selector prefixes:** `app` for the host and pages, `cipher` for cipher-kit,
  `enigma` / `caesar` / `vigenere` for the cipher remotes.
- **State:** local UI state in `signal(...)`; cross-app state goes through the
  repositories in `shared-domain`: `CiphersRepository` (saved settings, kept in
  step across browser tabs; not persisted), `MessagesRepository` (the open
  messages) and `SettingDraftRepository` (the Settings page's unsaved form).
  The host opens `WorkspaceService` after sign-in. If the saved shape changes
  and `VERSION` is raised, older workspaces are deleted unless you convert them.
  Design: [enigma-ui-state.md](../docs/ui/enigma-ui-state.md).
- **Enigma parts:** change a setting's model, reflector or rotors through
  `models/machine-parts.ts` in `apps/cipher-enigma`, which keeps it valid and leaves
  out the wirings; the server takes those from the model and refuses stale ones.

## How to add code

### A feature/page inside an existing remote
Add a component under `apps/<remote>/src/app/` and route to it from that remote's
`remote-entry/entry.routes.ts`. No host changes needed.

### A new cipher type
1. On the server, add the type; its `AddCipher` call names the remote (see
   [its CLAUDE.md](../conundrum-ui-angular.Server/CLAUDE.md)).
2. Copy `apps/cipher-vigenere/`, the smallest plug-in. Give it a unique project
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
