# CLAUDE.md — conundrum-ui-angular.Server

Guidance for working in the ASP.NET Core back end. See [README.md](README.md) for
the architectural overview; this file focuses on conventions and how to add code.

## What this is

The .NET 8 Web API host for Conundrum. It wraps the cipher engine in
[`Conundrum.Core`](../Conundrum.Core/) behind HTTP endpoints, stores cipher
settings in a MongoDB-compatible document database (local MongoDB, or **Azure
Cosmos DB for MongoDB** in Azure), and serves the Angular SPA. All real cipher
logic belongs in `Conundrum.Core`, not here — this project is the
web/hosting/persistence layer.

## Project map

- **`Controllers/`** — `[ApiController]` endpoints under `api/[controller]`:
  `EncryptController` (`POST api/encrypt`) and `CipherSettingsController` (CRUD on
  `api/ciphersettings`). Keep them thin: map/validate, delegate, shape the DTO.
- **`Persistence/`** — `ICipherSettingsRepository` + `MongoCipherSettingsRepository`,
  `MongoOptions`, `MongoMappings` (BSON class maps), and
  `CipherSettingsInitializer` (indexes + optional preset seeding at startup).
- **`Factory/`** — `EnigmaMachineFactory`: preset `EnigmaMachineSetting`s
  (`CreateSetting`) and machines built from them (`Create`).
- **`Models/`** — web DTOs: `CipherSettingDto` (+ rotor/reflector records),
  `CipherSettingMapper`, `EncodeRequest`/`EncodeResponse`.
- **`Program.cs`** — bootstrap, DI, middleware pipeline.

## Key facts (read before editing)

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
- **`Mongo:SeedPresets`** (true in Development) inserts the two presets when no
  Enigma settings exist — against whatever database the connection string names.
- **Mongo concerns stay here.** `Conundrum.Model` is storage-agnostic (string
  ids, no attributes); `MongoMappings.Register()` maps `Id` ↔ ObjectId, sets the
  `_t` discriminator (`Enigma`, `Caesar`), camelCases element names, stores
  `char` as string and unmaps `CollectionName`. Register new model types there.
- **Two model families exist** — web DTOs in `conundrum_ui_angular.Server.Models`
  and domain types in `Conundrum.Model`. Never return `Conundrum.Model` types from
  a controller; map through `CipherSettingMapper`.
- **Machines are stateful**, so `EncryptController` builds a fresh machine per
  request (from the stored setting or the preset). Encoding therefore always
  starts at the setting's starting positions; that's what makes decode = encode.
- **Validation** uses `EnigmaSettingValidator` (Core) through
  `CipherSettingMapper.TryToDomain`; failures return `ValidationProblemDetails`
  (400). Invalid characters in encode input also return 400.
- **Cosmos DB for MongoDB:** connection strings need `retryWrites=false`; sorting
  needs an index (the initializer creates one on `name`); enable server-side
  retry on the account for 429s.

## Conventions

- Target **.NET 8**, nullable + implicit usings enabled — don't add redundant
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

### A new Enigma preset
Add a value to `EnigmaPreset` and a `switch` arm in
`EnigmaMachineFactory.CreateSetting`. Seeding picks it up automatically.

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
```

Swagger UI: `https://localhost:7020/swagger` (Development). Requests for manual
testing are in [`conundrum-ui-angular.Server.http`](conundrum-ui-angular.Server.http).
The [`Dockerfile`](Dockerfile) (build from the repo root) builds the client too
and lays out `wwwroot/` with the host plus `remotes/<name>/`.
