# CLAUDE.md — conundrum-ui-angular.Server

Guidance for working in the ASP.NET Core back end. See [README.md](README.md) for
the architectural overview; this file focuses on rules, conventions and how to
add code.

## What this is

The .NET 10 Web API host for Conundrum. It wraps the cipher engine in
[`Conundrum.Core`](../Conundrum.Core/) behind HTTP endpoints, stores cipher
settings in a MongoDB-compatible document database (local MongoDB, or **Azure
Cosmos DB for MongoDB** in Azure), and serves the Angular SPA. All real cipher
logic belongs in `Conundrum.Core`, not here — this project is the
web/hosting/persistence layer.

## Project map

- **`Controllers/`** — `[ApiController]` endpoints: `EncryptController`
  (`POST api/encrypt`), `CipherSettingsController` (CRUD on
  `api/ciphersettings`, plus `CipherSettingsOptions` for the per-user cap), and
  `CiphersController` (`api/v2/ciphers`: the supported types, and
  `{type}/catalog` and `{type}/keys`).
- **`Ciphers/`** — what varies by cipher type. `CipherTypeRegistry` (the
  registered `CipherTypeDescriptor`s), the per-type interfaces
  (`ICipherCatalogProvider`, `ICipherKeysHandler`, `ICipherSettingMapper`),
  `CipherSettingMapper` (hands a setting of any type to its type's mapper),
  `CipherKeysHandler<…>` (the part of key presses every type shares),
  `CipherKeysResult`, `ICipherStarterSettings` (the templates a type gives a
  new user) and `AddCipherTypes`/`AddCipher`. One folder per type:
  `Ciphers/Enigma/`, `Ciphers/Caesar/`, `Ciphers/Vigenere/`.
- **`Authentication/`** — `ICurrentUser` / `HttpContextCurrentUser` (the caller's
  Entra `oid`) and `TestAuthHandler` (the `Testing`-only `X-Test-User` scheme).
- **`Users/`** — `UserProvisioner` (copies preset templates into a user's account
  once) and `UserProvisioningFilter` (runs it before every API action).
- **`Persistence/`** — `ICipherSettingsRepository` + `MongoCipherSettingsRepository`,
  `IUserRepository` + `MongoUserRepository`, `MongoOptions`, `MongoMappings` (BSON
  class maps), and `CipherSettingsInitializer` (indexes + optional template
  seeding at startup).
- **`Factory/`** (namespace `…Server.Factories`) — `EnigmaMachineFactory`:
  preset `EnigmaMachineSetting`s (`CreateSetting`, wirings from Core's
  `EnigmaCatalog`) and machines built from them (`Create`).
- **`Models/`** — web DTOs: the abstract `CipherSettingDto` with
  `EnigmaSettingDto` (+ rotor/reflector/Uhr records), `CaesarSettingDto`,
  `VigenereSettingDto` and `CipherSettingDtoConverter`, `CipherTypeDto`, `EncodeRequest`/`EncodeResponse`,
  `EnigmaCatalogDto`, `CaesarCatalogDto`, `VigenereCatalogDto`, and
  `CipherKeysRequest<T>` with each type's request and response
  (`EnigmaKeysModels.cs`, `CaesarKeysModels.cs`, `VigenereKeysModels.cs`).
- **`Program.cs`** — bootstrap, DI, middleware pipeline.

## Architecture rules

The cross-layer rules `X-1` to `X-10` are in the [root guide](../CLAUDE.md).
These add to them; "Key facts" below has the detail behind several. The ids are
stable: cite them, add new ones at the end, and never renumber.

- **S-1 Thin controllers.** A controller reads the request, calls helpers in
  order and picks the status. Actions that do I/O are async and take a
  `CancellationToken`. *Violation:* validation rules, queries or machine
  construction in an action.
- **S-2 Composition root.** `Program.cs`, with the `Add…` extensions it calls,
  is the only place that picks concrete classes. *Violation:* a repository,
  mapper or handler created with `new` outside it and the tests.
- **S-3 Keyed services per cipher type.** A type registers its descriptor,
  `ICipherSettingMapper`, `ICipherCatalogProvider`, `ICipherKeysHandler` and,
  if it has starter settings, `ICipherStarterSettings` under its discriminator
  with one `AddCipher` call. Turn a route's `{type}`
  into the canonical key with `CipherTypeRegistry.TryFind` before resolving.
  *Violation:* a type check in a controller, the repository or
  `UserProvisioner`; keyed resolution with the raw route value.
- **S-4 Shared handler base.** `CipherKeysHandler<…>` finds the setting, checks
  its revision and records its use. A type writes only the code that runs its
  machine. *Violation:* a type's handler re-implementing lookup, revision or
  last-used logic.
- **S-5 HTTP-free handlers.** A type's handler returns a `CipherKeysResult` and
  the controller picks the response. *Violation:* an MVC type
  (`ActionResult`, `ProblemDetails`, `ModelState`) under `Ciphers/<Type>/`.
- **S-6 Repositories behind interfaces.** `ICipherSettingsRepository` and
  `IUserRepository` speak the app's language, and every method except the
  template ones takes the owner (X-5). MongoDB types stay in `Persistence/`
  and its registrations. *Violation:* a MongoDB type anywhere else; an
  interface method that `InMemoryCipherSettingsRepository` (unit tests) doesn't
  honour the same way.
- **S-7 Storage mapping in one file.** `MongoMappings.Register()` maps ids,
  discriminators, element names and `char`. *Violation:* a class map
  registered elsewhere; a new model type with no class map.
- **S-8 DTOs and mappers at the edge.** `Models/` holds the wire records.
  `CipherSettingMapper` hands each setting to its type's mapper, which
  validates with Core's validator as it maps. *Violation:* an action taking or
  returning a `Conundrum.Model` type; a validation rule written here that
  belongs in Core.
- **S-9 Polymorphic settings.** `CipherSettingDtoConverter` reads `type`
  wherever it is in the body; an unsupported type answers 400; a stored
  setting keeps its type. *Violation:* `[JsonPolymorphic]` on the base DTO; a
  PUT path that lets `type` change.
- **S-10 Identity through `ICurrentUser`.** The owner is the caller's `oid`.
  Presets are owner-less templates, never served, and copied once per user by
  `UserProvisioner`. *Violation:* an owner taken from a DTO or read from
  `HttpContext` outside `Authentication/`; a template returned by an API
  query.
- **S-11 Optimistic concurrency.** `Revision` is 1 on create and +1 on each
  PUT; `ReplaceAsync` filters on the expected revision, and a mismatch answers
  409. *Violation:* an update path that skips the revision filter; a
  `TouchAsync` that changes the revision.
- **S-12 Upgrade on read.** Legacy Enigma documents are upgraded by the mapper
  on read, on write and when templates are copied. *Violation:* a path that
  returns or stores a setting without `Model`.
- **S-13 The registry drives the lists.** The Mongo `_t` filter (documents of
  an unregistered type are hidden) and Swagger's `oneOf` list both read
  `CipherTypeRegistry`. *Violation:* a new type that has to edit either; a
  list query that reads every document whatever its type.
- **S-14 Test sign-in stays in `Testing`.** `TestAuthHandler` is registered
  only in that environment. *Violation:* the handler behind a flag, or in
  Development or Production.
- **S-15 Safe logging.** `ILogger<T>` with message templates. *Violation:*
  plaintext, ciphertext, settings or tokens in a log call; string
  interpolation in a template.
- **S-16 Lifetimes.** Repositories, the registry, mappers, catalog providers,
  starter settings and `UserProvisioner` are stateless singletons. Keys handlers and
  `ICurrentUser` are scoped. Machines are never registered (X-7).
  *Violation:* a singleton that depends on a scoped service, or that keeps
  per-user state with no bound.
- **S-17 Route versions** (D-1). New routes go under `api/v2/…`. `api/encrypt`
  and `api/ciphersettings` are the first, unversioned version: they get no new
  actions. A released route keeps its path and its existing fields; add
  fields, don't rename or remove them. *Violation:* a new unversioned route; a
  renamed field on a released DTO.
- **S-18 Errors by kind** (X-10). Input errors go through `ValidationProblem`,
  keyed by the field. 404 and 409 answer problem details with a `title`.
  Core's `ArgumentException` for bad input maps to 400, never 500.
- **S-19 Configuration.** Options classes are bound with
  `ValidateDataAnnotations().ValidateOnStart()` (X-9). Time comes from the
  injected `TimeProvider`. `appsettings.json` holds no value that belongs to
  one environment. *Violation:* `DateTime.UtcNow`; an environment's endpoint
  or id in `appsettings.json`.
- **S-20 Tests.** A new route gets unit tests with the in-memory repository; a
  persistence path gets an integration test; an owner-scoped route gets an
  integration test that a second user is answered 404.

### Documented exceptions

Accepted, with what retires each:

- **`POST api/encrypt`** is Enigma-only, and `EncryptController` builds and
  runs the machine itself (S-1, S-3, X-4). It stays as a route (D-3) and is
  retired as an exception when it delegates to the Enigma keys handler.
- **`EnigmaMachineFactory.CreateSetting`** switches on `EnigmaPreset` (X-3).
  A new preset is a new arm.
- **`CipherSettingDtoConverter`** reads a missing `type` as Enigma (X-4):
  settings and clients from before types existed.

Gaps to fix, not to copy:

- `EnigmaKeysHandler` turns position letters into indexes itself (X-2).
- `CaesarStarterSettings` and `VigenereStarterSettings` choose the bypass
  characters, and the second its name, themselves (C-13). With
  `EnigmaMachineFactory` above, they go when starter settings are catalog
  data in Core.
- `UserProvisioner` keeps a dictionary entry per user until the process
  restarts (S-16).

### Planned direction

Not rules yet, so don't flag their absence. Do flag a change that makes them
harder, such as new logic in a controller or a MongoDB type outside
`Persistence/`.

- Use cases move out of the controllers into an Application layer.
- A separate Mongo infrastructure project, with versioned documents.
- Architecture tests (ArchUnitNET) for S-5, S-6 and X-4, and one contract
  test that every repository implementation passes.
- A frozen OpenAPI snapshot per API version (S-17).

## Key facts (read before editing)

- **All of `/api` requires sign-in** (`MapControllers().RequireAuthorization()`);
  static files and the SPA fallback stay anonymous. Tokens are Entra ID v2
  access tokens (`Microsoft.Identity.Web`, `AzureAd` section, `TenantId: common`
  = work, school and personal Microsoft accounts). **Startup fails if
  `AzureAd:ClientId` is empty** outside the `Testing` environment.
  `appsettings.Development.json` holds the local dev API registration's id
  (`infra/stacks/local`); deployed environments set `AzureAd__ClientId`.
- **Settings are per user.** `CipherSetting.OwnerUserId` = the caller's `oid`
  (via `ICurrentUser`, never from the request body). Every repository method
  except template ones filters on it; another user's id answers 404. Settings
  with a `null`/missing owner are **preset templates**: never served by the API,
  only copied into each user's account on their first request (`Users`
  collection `_id` = `oid` is the copy-once lock). Users may store at most
  `CipherSettings:MaxPerUser` (50) settings → 409. Encrypting with a stored
  setting sets its `date` (last used) to today.
- **`Testing` environment** swaps Entra for `TestAuthHandler`: any request with
  an `X-Test-User: <id>` header is signed in as that id. Integration tests and
  the API E2E suite rely on it.
- **`VaultUri` is optional.** When set (a deployed site sets it; the launch
  profiles don't), Key Vault is
  added to configuration via `DefaultAzureCredential`; without it the app uses
  appsettings / user secrets / env vars only. In **Development**, an Azure sign-in
  failure (e.g. an expired Visual Studio token when you set `VaultUri` yourself)
  logs a warning and skips Key Vault; in other environments it still fails
  startup.
- **Connection string resolution:** `Mongo:ConnectionString` →
  `ConnectionStrings:ConundrumDBConnection` (Key Vault secret
  `ConnectionStrings--ConundrumDBConnection`). Database: `Mongo:DatabaseName` →
  `ConnectionStrings:ConundrumDBName` → `conundrum`. `appsettings.Development.json`
  points at `mongodb://localhost:27018` (root `docker-compose.yml`), **but user
  secrets override it**, so check them. Use the
  `ConnectionStrings__ConundrumDBConnection` env var to force local Mongo.
- **Application Insights** has no connection string in `appsettings.json`: a
  local or test run sends nothing, and a deployed site gets
  `ApplicationInsights__ConnectionString` from its app settings.
- **`Mongo:SeedPresets`** (true in Development) inserts each type's starter
  templates (`ICipherStarterSettings`) when the type has none, and replaces
  every template when a type calls one of its own outdated —
  against whatever database the connection string names.
- **Mongo concerns stay here.** `Conundrum.Model` is storage-agnostic (string
  ids, no attributes); `MongoMappings.Register()` maps `Id` ↔ ObjectId, sets the
  `_t` discriminator (`Enigma`, `Caesar`, `Vigenere`), camelCases element names, stores
  `char` as string and unmaps `CollectionName`. Register new model types there.
- **Cipher types are keyed services.** The key is the setting discriminator
  (`"Enigma"`), and keyed DI compares keys exactly, which is why S-3 asks for
  `CipherTypeRegistry.TryFind` (it ignores case) first.
- **Setting JSON is polymorphic.** `CipherSettingDtoConverter` is added to
  MVC's `JsonOptions`, so read raw bodies with those options.
  `CiphersController.Keys` takes a `JsonElement`, because the body's class
  depends on the route, then validates it as MVC would.
- **Machines are stateful**, so every request builds a fresh machine (from the
  stored setting, an inline one or the preset). `api/encrypt` starts at the
  setting's positions; `api/v2/ciphers/enigma/keys` starts at the `positions` the
  client sends and returns where the wheels end up; `caesar/keys` does the same
  with `position`, and needs a `direction` because Caesar isn't reciprocal.
  `vigenere/keys` takes a `direction` too, and its state is the `upcomingKey`: the
  handler checks the setting first, then builds a machine whose key is the
  upcoming one. The server keeps no session.
- **A stored setting keeps its type.** A PUT that would change it answers 400:
  messages hold state that only fits the type they were started with.
- **Enigma setting shape.** `Model` set and rotors **left to right**. Documents without
  a `Model` are legacy (rotors right to left): `EnigmaSettingMapper.ToDto`
  upgrades them on read (via Core's `EnigmaSettingUpgrader`), `TryToDomain`
  upgrades a model-less request before it's stored, and `UserProvisioner`
  upgrades template copies.
- **Revisions.** A PUT without `revision` reads the current one and always
  wins. Documents with no `revision` element count as 1 (`RevisionIs` in the
  Mongo repository). `ReplaceAsync` returns `ReplaceResult.Conflict` → 409.
- **Validation** uses Core's validator for the type (`EnigmaSettingValidator`,
  `CaesarSettingValidator`, `VigenereSettingValidator`) through
  `CipherSettingMapper.TryToDomain`; failures return `ValidationProblemDetails`
  (400). Invalid characters in encode input also return 400.
- **Cosmos DB for MongoDB:** connection strings need `retryWrites=false`; sorting
  needs an index (the initializer creates `{ownerUserId, name}`); enable server-side
  retry on the account for 429s.

## Conventions

- Target **.NET 10**, nullable + implicit usings enabled — don't add redundant
  `using` lines. Root namespace is `conundrum_ui_angular.Server` (underscores).
- Controllers: `[ApiController]`, constructor injection, and a route to S-17:
  `api/v2/<name>` for a new controller (`CiphersController` is the model).
- XML doc comments on public members.

## How to add code

### A new API endpoint
1. Add an action to a controller (or a new `[ApiController]` class) under
   `api/v2/` (S-17).
2. Define request/response DTOs in `Models/`; map to/from `Conundrum.Model`.
3. Get data through a repository interface registered in `Program.cs`.
4. Add the tests S-20 asks for (`Tests/Conundrum.Server.Tests.Unit`,
   `Tests/Conundrum.Server.Tests.Integration`), and a request in the `.http`
   file.

### A new cipher type
1. Core: the machine, a `CipherSetting` subclass with a `MachineType`, a
   validator and any reference data. Register its class map in
   `MongoMappings.Register()`. A new Core project also needs a
   `ProjectReference` and a `COPY` line in the `Dockerfile`.
2. `Models/`: a setting record deriving from `CipherSettingDto`, a request class
   deriving from `CipherKeysRequest<T>`, and the response.
3. `Ciphers/<Type>/`: an `ICipherSettingMapper`, an `ICipherCatalogProvider`, a
   keys handler deriving from `CipherKeysHandler<…>`, and an `Add<Type>()` that
   calls `AddCipher` with the one-sentence description from the type's Core
   catalog (D-11). To give new users a setting of the type, add an
   `ICipherStarterSettings` and name it as `AddCipher`'s last type argument.
4. Call `Add<Type>()` in `Program.cs`. The routes, the type list, settings CRUD
   and Swagger pick it up from there. The type list keeps the order of the
   calls, simplest first, and a client starts a new setting on the first
   (D-10).
5. The client needs a remote with the name given to `AddCipher`, or it lists the
   type as unsupported: see its
   [CLAUDE.md](../conundrum-ui-angular.client/CLAUDE.md).

### A new Enigma preset
Add a value to `EnigmaPreset` and a `switch` arm in
`EnigmaMachineFactory.CreateSetting`; set `Model` and take wirings from
`EnigmaCatalog`. `EnigmaStarterSettings` makes a template of every preset.
Seeding picks it up only in a database with no Enigma templates, so existing
databases keep their old templates (delete them to reseed).

### A new persisted entity
1. Model it in `Conundrum.Model` (string `Id`, plain get/set properties).
2. Register its class map in `MongoMappings.Register()`.
3. Add a repository interface + Mongo implementation in `Persistence/` and
   register it as a singleton in `Program.cs`; add indexes in the initializer.

## Build, run & test

```bash
docker compose up -d mongo        # from the repo root: local Mongo on :27018
dotnet run                        # launch profile (SPA proxy, no Key Vault); or:
ConnectionStrings__ConundrumDBConnection=mongodb://localhost:27018 dotnet run --no-launch-profile

dotnet test ../conundrum-ui-angular.sln   # unit + integration (Docker required)

# API E2E (Tests/E2E): run the server in the Testing environment on :5080, then
ASPNETCORE_ENVIRONMENT=Testing ConnectionStrings__ConundrumDBConnection=mongodb://localhost:27018   Mongo__SeedPresets=true ASPNETCORE_URLS=http://localhost:5080 dotnet run --no-launch-profile
dotnet test ../Tests/E2E/Conundrum.E2E.Api
```

Swagger UI: `https://localhost:7020/swagger` (Development). Requests for manual
testing are in [`conundrum-ui-angular.Server.http`](conundrum-ui-angular.Server.http).
The [`Dockerfile`](Dockerfile) (build from the repo root) builds the client too
and lays out `wwwroot/` with the host plus `remotes/<name>/`.
