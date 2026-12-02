# conundrum-ui-angular.Server

The ASP.NET Core (.NET 8) Web API back end for **Conundrum**, a cipher-machine
simulator. It exposes HTTP endpoints for encoding text through Enigma machines,
stores cipher settings in a document database, and serves the Angular
micro-frontend app (`conundrum-ui-angular.client`) as static files.

The cipher logic itself lives in the [`Conundrum.Core`](../Conundrum.Core/)
solution; this project is the web/hosting/persistence layer that wraps it.

## Responsibilities

- **Cipher API** — encode strings with a stored setting or a built-in preset.
- **Cipher settings** — validated CRUD over the `Ciphers` collection.
- **SPA host** — serve the built host app, its federated remotes under
  `/remotes/<name>/`, and fall back to `index.html`.
- **Cross-cutting** — Swagger/OpenAPI, ProblemDetails errors, Application
  Insights, optional Azure Key Vault configuration.

## Tech stack

- ASP.NET Core Web API, **.NET 8**, nullable + implicit usings enabled.
- **MongoDB.Driver 3** against local **MongoDB** or **Azure Cosmos DB for
  MongoDB** (`conundrumdb-dev` in Azure).
- **Azure.Identity** + Key Vault configuration provider (optional `VaultUri`).
- **Application Insights**, **Swashbuckle**.
- Tests: **xUnit**, **Testcontainers.MongoDb**, `Microsoft.AspNetCore.Mvc.Testing`.

## Project layout

| Folder | Contents |
| --- | --- |
| `Controllers/` | `EncryptController`, `CipherSettingsController`. |
| `Persistence/` | `ICipherSettingsRepository`, `MongoCipherSettingsRepository`, `MongoOptions`, `MongoMappings`, `CipherSettingsInitializer`. |
| `Factory/` | `EnigmaMachineFactory` — preset settings and machines. |
| `Models/` | Web DTOs (`CipherSettingDto`, `EncodeRequest`/`Response`) and `CipherSettingMapper`. |
| `Properties/` | `launchSettings.json` and service-dependency configuration. |
| `Program.cs` | Bootstrap, DI, middleware pipeline. |

## Architecture

```
Angular client / Swagger
        │  HTTP (api/[controller])
        ▼
   Controller ──► CipherSettingMapper ──► EnigmaSettingValidator (Core)
        │                    │
        │                    ▼
        │        ICipherSettingsRepository ──► MongoDB / Cosmos DB for MongoDB
        ▼
   new EnigmaMachine(setting)  (Conundrum.Core)
```

### API endpoints

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `api/encrypt` | Encode `input` with `cipherSettingId` (or the one-rotor preset). Returns output + final rotor positions. 404 for an unknown id, 400 for unsupported characters. |
| `GET` | `api/ciphersettings` | List stored Enigma settings (ordered by name). |
| `GET` | `api/ciphersettings/{id}` | Get one setting (404 if unknown/malformed id). |
| `POST` | `api/ciphersettings` | Create; validated (400 `ValidationProblemDetails`), returns 201 + `Location`. |
| `PUT` | `api/ciphersettings/{id}` | Replace; 400 on validation/id mismatch, 404 if missing. |
| `DELETE` | `api/ciphersettings/{id}` | Delete; 204 or 404. |

Encoding is stateless: every request starts from the setting's starting
positions, so sending the ciphertext back with the same `cipherSettingId`
decodes it. Letters are upper-cased; other characters must be in the setting's
`bypassCharacters`.

### Document model

Settings live in the `Ciphers` collection as polymorphic documents:

```json
{
  "_id": ObjectId("..."), "_t": ["CipherSetting", "Enigma"],
  "date": "2026-09-27", "type": "Enigma", "name": "...", "summary": "...",
  "rotors": [{ "name": "I", "startingPosition": "A", "position": null,
               "ringSetting": 0, "map": "EKMF...", "notches": "Q" }],
  "reflector": { "map": "YRUH...", "name": "B" },
  "plugboard": { "pairs": ["AB", "CD"] },
  "bypassCharacters": [" ", "-"]
}
```

Mappings are registered in `Persistence/MongoMappings.cs`, so `Conundrum.Model`
stays free of database attributes. Documents written by the old adapter (no
`_t`, PascalCase fields) are not read by the repository.

### Configuration & secrets

| Setting | Source | Default |
| --- | --- | --- |
| `VaultUri` | env var / launch profile | unset → Key Vault not used |
| `ConnectionStrings:ConundrumDBConnection` | Key Vault (`ConnectionStrings--ConundrumDBConnection`), user secrets, env var, `appsettings.Development.json` | dev: `mongodb://localhost:27018` |
| `Mongo:DatabaseName` | config, else `ConnectionStrings:ConundrumDBName` | `conundrum` |
| `Mongo:CiphersCollection` | config | `Ciphers` |
| `Mongo:SeedPresets` | config | `true` in Development |

For Cosmos DB for MongoDB the connection string must include
`retryWrites=false`. Never commit credentials.

## Running locally

```bash
docker compose up -d mongo          # from the repo root
cd conundrum-ui-angular.Server
dotnet run                           # launch profile: sets VaultUri, starts the SPA proxy
# or force local Mongo and skip Key Vault:
ConnectionStrings__ConundrumDBConnection=mongodb://localhost:27018 dotnet run --no-launch-profile
```

- API + Swagger: `https://localhost:7020/swagger` (or `http://localhost:5080`).
- User secrets override `appsettings.Development.json`; if yours point at Cosmos,
  the app (and dev seeding) uses Cosmos.

## Tests

```bash
dotnet test ../conundrum-ui-angular.sln
```

- `Tests/Conundrum.Server.Tests.Unit` — mapper, validation and controller tests
  against an in-memory repository.
- `Tests/Conundrum.Server.Tests.Integration` — the real API
  (`WebApplicationFactory<Program>`) against a throwaway `mongo:7` container
  (Testcontainers; **Docker required**).

## Docker

The multi-stage [`Dockerfile`](Dockerfile) builds the Angular host and remotes
(Node 22), builds the API, and lays out `wwwroot/` with the host at the root, the
remotes under `/remotes/<name>/`, and a same-origin federation manifest.

```bash
# from the repo root
docker build -t conundrum -f conundrum-ui-angular.Server/Dockerfile .
docker run -p 8080:8080 -e ConnectionStrings__ConundrumDBConnection="mongodb://host.docker.internal:27018" conundrum
```
