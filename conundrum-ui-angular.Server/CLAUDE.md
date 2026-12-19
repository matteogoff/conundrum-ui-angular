# CLAUDE.md — conundrum-ui-angular.Server

Guidance for working in the ASP.NET Core back end. See [README.md](README.md) for
the architectural overview; this file focuses on conventions and how to add code.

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
  `{type}/catalog` and `{type}/keys`). Keep them thin: map/validate, delegate,
  shape the DTO.
- **`Ciphers/`** — what varies by cipher type. `CipherTypeRegistry` (the
  registered `CipherTypeDescriptor`s), the per-type interfaces
  (`ICipherCatalogProvider`, `ICipherKeysHandler`, `ICipherSettingMapper`),
  `CipherSettingMapper` (hands a setting of any type to its type's mapper),
  `CipherKeysHandler<…>` (the part of key presses every type shares) and
  `AddCipherTypes`/`AddCipher`. One folder per type: `Ciphers/Enigma/`,
  `Ciphers/Caesar/`.
- **`Authentication/`** — `ICurrentUser` / `HttpContextCurrentUser` (the caller's
  Entra `oid`) and `TestAuthHandler` (the `Testing`-only `X-Test-User` scheme).
- **`Users/`** — `UserProvisioner` (copies preset templates into a user's account
  once) and `UserProvisioningFilter` (runs it before every API action).
- **`Persistence/`** — `ICipherSettingsRepository` + `MongoCipherSettingsRepository`,
  `IUserRepository` + `MongoUserRepository`, `MongoOptions`, `MongoMappings` (BSON
  class maps), and `CipherSettingsInitializer` (indexes + optional template
  seeding at startup).
- **`Factory/`** — `EnigmaMachineFactory`: preset `EnigmaMachineSetting`s
  (`CreateSetting`, wirings from Core's `EnigmaCatalog`) and machines built from
  them (`Create`).
- **`Models/`** — web DTOs: the abstract `CipherSettingDto` with
  `EnigmaSettingDto` (+ rotor/reflector/Uhr records), `CaesarSettingDto` and
  `CipherSettingDtoConverter`, `CipherTypeDto`, `EncodeRequest`/`EncodeResponse`,
  `EnigmaCatalogDto`, `CaesarCatalogDto`, and `CipherKeysRequest<T>` with each
  type's request and response (`EnigmaKeysModels.cs`, `CaesarKeysModels.cs`).
- **`Program.cs`** — bootstrap, DI, middleware pipeline.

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
  the API E2E suite rely on it. It is never registered in Development or
  Production.
- **`VaultUri` is optional.** When set (the launch profiles set it), Key Vault is
  added to configuration via `DefaultAzureCredential`; without it the app uses
  appsettings / user secrets / env vars only. In **Development**, an Azure sign-in
  failure (e.g. Visual Studio's expired token inside the "Container (Dockerfile)"
  profile, where `az`/PowerShell aren't available) logs a warning and skips Key
  Vault; in other environments it still fails startup.
- **Connection string resolution:** `Mongo:ConnectionString` →
  `ConnectionStrings:ConundrumDBConnection` (Key Vault secret
  `ConnectionStrings--ConundrumDBConnection`). Database: `Mongo:DatabaseName` →
  `ConnectionStrings:ConundrumDBName` → `conundrum`. `appsettings.Development.json`
  points at `mongodb://localhost:27018` (root `docker-compose.yml`), **but user
  secrets override it** — this machine's user secrets point at Cosmos
  `conundrumdb-dev`. Use `ConnectionStrings__ConundrumDBConnection` env var to
  force local Mongo.
- **`Mongo:SeedPresets`** (true in Development) inserts the two preset templates
  when no templates exist, and replaces templates still in the legacy shape —
  against whatever database the connection string names.
- **Mongo concerns stay here.** `Conundrum.Model` is storage-agnostic (string
  ids, no attributes); `MongoMappings.Register()` maps `Id` ↔ ObjectId, sets the
  `_t` discriminator (`Enigma`, `Caesar`), camelCases element names, stores
  `char` as string and unmaps `CollectionName`. Register new model types there.
- **Two model families exist** — web DTOs in `conundrum_ui_angular.Server.Models`
  and domain types in `Conundrum.Model`. Never return `Conundrum.Model` types from
  a controller; map through `CipherSettingMapper`.
- **Cipher types are keyed services.** The key is the setting discriminator
  (`"Enigma"`), and keyed DI compares keys exactly, so turn a route's `{type}`
  into the canonical one with `CipherTypeRegistry.TryFind` (which ignores case)
  before resolving. Don't branch on the type in controllers, the repository or
  `UserProvisioner`. Exceptions: `api/encrypt` is Enigma-only by design, and
  `CipherSettingsInitializer` seeds only Enigma presets.
- **Setting JSON is polymorphic.** `CipherSettingDtoConverter` reads `type`
  wherever it is in the object (missing → `Enigma`; unsupported → 400) and
  creates that type's record. It's added to MVC's `JsonOptions`, so read raw
  bodies with those options. `CiphersController.Keys` takes a `JsonElement`,
  because the body's class depends on the route, then validates it as MVC would.
- **Unregistered types are hidden.** The Mongo repository only matches documents
  whose `_t` is a registered type, so one it can't read never breaks the list.
- **Machines are stateful**, so every request builds a fresh machine (from the
  stored setting, an inline one or the preset). `api/encrypt` starts at the
  setting's positions; `api/v2/ciphers/enigma/keys` starts at the `positions` the
  client sends and returns where the wheels end up; `caesar/keys` does the same
  with `position`, and needs a `direction` because Caesar isn't reciprocal. The
  server keeps no session.
- **A stored setting keeps its type.** A PUT that would change it answers 400:
  messages hold state that only fits the type they were started with.
- **Enigma setting shape.** `Model` set and rotors **left to right**. Documents without
  a `Model` are legacy (rotors right to left): `EnigmaSettingMapper.ToDto`
  upgrades them on read (via Core's `EnigmaSettingUpgrader`), `TryToDomain`
  upgrades a model-less request before it's stored, and `UserProvisioner`
  upgrades template copies. Never store a new setting without `Model`.
- **Revisions (optimistic concurrency).** `CipherSetting.Revision` is 1 on
  create and +1 on every PUT; `ReplaceAsync` filters on the expected revision
  and returns `ReplaceResult.Conflict` → 409. A PUT without `revision` reads the
  current one and always wins. Documents with no `revision` element count as 1
  (`RevisionIs` in the Mongo repository). `TouchAsync` (last-used date) never
  changes the revision.
- **Validation** uses Core's validator for the type (`EnigmaSettingValidator`,
  `CaesarSettingValidator`) through `CipherSettingMapper.TryToDomain`; failures return `ValidationProblemDetails`
  (400). Invalid characters in encode input also return 400.
- **Cosmos DB for MongoDB:** connection strings need `retryWrites=false`; sorting
  needs an index (the initializer creates `{ownerUserId, name}`); enable server-side
  retry on the account for 429s.

## Conventions

- Target **.NET 10**, nullable + implicit usings enabled — don't add redundant
  `using` lines. Root namespace is `conundrum_ui_angular.Server` (underscores).
- Controllers: `[ApiController]` + `[Route("api/[controller]")]`, constructor
  injection, async actions taking a `CancellationToken`.
- Logging via `ILogger<T>` with message templates; never log plaintext/ciphertext.
- XML doc comments on public members.

## How to add code

### A new API endpoint
1. Add an action to a controller (or a new `[ApiController]` class).
2. Define request/response DTOs in `Models/`; map to/from `Conundrum.Model`.
3. Get data through a repository interface registered in `Program.cs`.
4. Add unit tests (`Tests/Conundrum.Server.Tests.Unit`, fake repository) and, for
   persistence paths, an integration test (`Tests/Conundrum.Server.Tests.Integration`).

### A new cipher type
1. Core: the machine, a `CipherSetting` subclass with a `MachineType`, and a
   validator. Register its class map in `MongoMappings.Register()`. A new Core
   project also needs a `ProjectReference` and a `COPY` line in the `Dockerfile`.
2. `Models/`: a setting record deriving from `CipherSettingDto`, a request class
   deriving from `CipherKeysRequest<T>`, and the response.
3. `Ciphers/<Type>/`: an `ICipherSettingMapper`, an `ICipherCatalogProvider`, a
   keys handler deriving from `CipherKeysHandler<…>`, and an `Add<Type>()` that
   calls `AddCipher`.
4. Call `Add<Type>()` in `Program.cs`. The routes, the type list, settings CRUD
   and Swagger pick it up from there.
5. The client needs a remote with the name given to `AddCipher`, or it lists the
   type as unsupported: see its
   [CLAUDE.md](../conundrum-ui-angular.client/CLAUDE.md).

### A new Enigma preset
Add a value to `EnigmaPreset` and a `switch` arm in
`EnigmaMachineFactory.CreateSetting`; set `Model` and take wirings from
`EnigmaCatalog`. Seeding picks it up only in a database with no templates, so
existing databases keep their old templates (delete them to reseed).

### A new persisted entity
1. Model it in `Conundrum.Model` (string `Id`, plain get/set properties).
2. Register its class map in `MongoMappings.Register()`.
3. Add a repository interface + Mongo implementation in `Persistence/` and
   register it as a singleton in `Program.cs`; add indexes in the initializer.

## Build, run & test

```bash
docker compose up -d mongo        # from the repo root: local Mongo on :27018
dotnet run                        # launch profile (sets VaultUri); or:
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
