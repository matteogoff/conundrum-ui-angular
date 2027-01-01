# conundrum-ui-angular.Server

The ASP.NET Core (.NET 10) Web API back end for **Conundrum**, a cipher-machine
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

- ASP.NET Core Web API, **.NET 10**, nullable + implicit usings enabled.
- **MongoDB.Driver 3** against local **MongoDB** or **Azure Cosmos DB for
  MongoDB** (created per environment by `infra/`).
- **Azure.Identity** + Key Vault configuration provider (optional `VaultUri`).
- **Application Insights**, **Swashbuckle**.
- Tests: **xUnit**, **Testcontainers.MongoDb**, `Microsoft.AspNetCore.Mvc.Testing`.

## Project layout

| Folder | Contents |
| --- | --- |
| `Controllers/` | `EncryptController`, `CipherSettingsController`, `CiphersController`. |
| `Ciphers/` | The cipher type registry, the per-type interfaces and their shared base classes. One folder per type (`Enigma/`, `Caesar/`, `Vigenere/`): setting mapper, catalog provider, keys handler, registration. |
| `Persistence/` | `ICipherSettingsRepository`, `MongoCipherSettingsRepository`, `MongoOptions`, `MongoMappings`, `CipherSettingsInitializer`. |
| `Factory/` | `EnigmaMachineFactory` — preset settings and machines. |
| `Models/` | Web DTOs (`CipherSettingDto` with `EnigmaSettingDto`, `CaesarSettingDto` and `VigenereSettingDto`, `EncodeRequest`/`Response`, the catalog and keys shapes) and the polymorphic JSON converter. |
| `Properties/` | `launchSettings.json` and service-dependency configuration. |
| `Program.cs` | Bootstrap, DI, middleware pipeline. |

## Architecture

```
Angular client / Swagger
        │  HTTP (api/[controller])
        ▼
   Controller ──► CipherSettingMapper ──► the type's mapper ──► its validator (Core)
        │                    │
        │                    ▼
        │        ICipherSettingsRepository ──► MongoDB / Cosmos DB for MongoDB
        ▼
   the type's keys handler ──► its machine (Conundrum.Core)
```

### API endpoints

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `api/encrypt` | Encode `input` with `cipherSettingId` (or the one-rotor preset). Returns output + final rotor positions. 404 for an unknown id, 400 for unsupported characters. |
| `GET` | `api/ciphersettings` | List stored settings of every supported type (ordered by name). |
| `GET` | `api/ciphersettings/{id}` | Get one setting (404 if unknown/malformed id). |
| `POST` | `api/ciphersettings` | Create; validated (400 `ValidationProblemDetails`), returns 201 + `Location`. |
| `PUT` | `api/ciphersettings/{id}` | Replace and bump `revision`; 400 on validation/id mismatch or a different cipher type, 404 if missing, 409 if the body's `revision` is stale. |
| `DELETE` | `api/ciphersettings/{id}` | Delete; 204 or 404. |
| `GET` | `api/v2/ciphers` | The supported cipher types, simplest first: `type`, `displayName`, `description` (one sentence from the type's Core catalog), `remote` (the client's federation remote with the type's UI) and `reciprocal` (whether encrypting again decrypts). |
| `GET` | `api/v2/ciphers/{type}/catalog` | The type's reference data; 404 for an unsupported type. Every catalog has `about`: the `summary` sentence the type list gives, and a `description` paragraph. Enigma: every model with its `group`, `note`, rotors, Greek wheels and reflectors, plus the Enigma-Uhr code tables and the UKW-D letter mapping. Caesar: `presets`, ready-made ciphers, and `multipliers`, the affine alphabets. Vigenère: `variants`, each with the characters its key may have, an example key and whether it is reciprocal, and `maxKeyLength`. Cacheable (`Cache-Control: private, max-age=3600`). |
| `POST` | `api/v2/ciphers/{type}/keys` | Stateless key presses on an inline `setting` or a stored `cipherSettingId` (+ optional `revision`, 409 if stale). The rest of the body and the response are the type's own. Enigma: starts from optional `positions` (`"ADU"`, left to right) and `reflectorPosition`. Returns per key: output, positions, what stepped (incl. the double step) and the signal `path`; plus the final positions to send with the next batch. Caesar: needs `direction` (`"encrypt"` or `"decrypt"`) and starts from an optional `position` letter. Returns per key: output and position; plus the final position. Vigenère: needs `direction`, and starts from an optional `upcomingKey`, the key letters still to come. Returns per key: output and `upcomingKey`; plus the final `upcomingKey`. At most 500 keys. |

Encoding is stateless: every request starts from the positions it is given (or
the setting's own). On an Enigma, sending the ciphertext back with the same
setting decodes it; Caesar and Vigenère aren't reciprocal, so they have a
`direction`. Letters are upper-cased; other characters must be in the setting's
`bypassCharacters`.

**Cipher types.** `{type}` is the setting discriminator in any case:
`Enigma`, `Caesar` or `Vigenere` (no accent). A setting's `type` can be anywhere in the JSON, and a
request without one is read as Enigma. Adding a type means adding its classes and
one registration: see [CLAUDE.md](CLAUDE.md#a-new-cipher-type).

**Caesar setting shape.** `map` is the substitution alphabet (each letter A–Z
once), `startingPosition` a letter, and `step` how many letters the position
moves on before every letter, from 0 to 25. With 0 the shift is fixed, as in the
classic Caesar. Without a `step` it is 1. `bypassCharacters` can't contain
letters.

**Vigenère setting shape.** `variant` is a catalog id (`Vigenere`, `Gronsfeld`,
`Beaufort`, `VariantBeaufort`, `Autokey`, `Porta` or `QuagmireIII`), and `key`
has 1 to 40 characters: capital letters, or digits for a Gronsfeld. `alphabet`
is for a variant with a mixed alphabet, which the catalog marks with an
`exampleAlphabet`: the 26 capital letters, each once, in the order the cipher
counts them. Any other variant takes none, and the API answers `null` for it.
`bypassCharacters` can't contain letters.

**Enigma setting shape.** `model` is a catalog id (`EnigmaI`, `M4`, …) or `Custom`,
and `rotors` run left to right. The API always answers in this shape: documents
stored before models existed (no `model`, rotors right to left) are upgraded
when read. A request without `model` is read in that legacy order and stored as
`Custom`. For a catalog model the rotor and reflector `map`/`notches` may be
left empty; the catalog supplies them.

**Revisions.** Settings carry `revision`, 1 on create and +1 on each PUT
(using a setting doesn't change it). A PUT with a stale `revision` returns 409
and saves nothing; a PUT without one always saves. Documents with no stored
revision count as revision 1.

### Document model

Settings live in the `Ciphers` collection as polymorphic documents:

```json
{
  "_id": ObjectId("..."), "_t": ["CipherSetting", "Enigma"],
  "date": "2026-09-27", "type": "Enigma", "name": "...", "summary": "...",
  "ownerUserId": "...", "revision": 1, "model": "EnigmaI",
  "rotors": [{ "name": "I", "startingPosition": "A", "position": null,
               "ringSetting": 0, "map": "EKMF...", "notches": "Q" }],
  "reflector": { "map": "YRUH...", "name": "B", "startingPosition": "A",
                 "position": null, "ringSetting": 0, "pairs": [] },
  "plugboard": { "pairs": ["AB", "CD"] },
  "uhr": null,
  "bypassCharacters": [" ", "-"]
}
```

Mappings are registered in `Persistence/MongoMappings.cs`, so `Conundrum.Model`
stays free of database attributes. Documents written by the old adapter (no
`_t`, PascalCase fields) are not read by the repository.

### Configuration & secrets

| Setting | Source | Default |
| --- | --- | --- |
| `VaultUri` | env var (a deployed site's app setting) | unset → Key Vault not used |
| `ApplicationInsights:ConnectionString` | env var (a deployed site's app setting) | unset → no telemetry sent |
| `ConnectionStrings:ConundrumDBConnection` | Key Vault (`ConnectionStrings--ConundrumDBConnection`), user secrets, env var, `appsettings.Development.json` | dev: `mongodb://localhost:27018` |
| `Mongo:DatabaseName` | config, else `ConnectionStrings:ConundrumDBName` | `conundrum` |
| `Mongo:CiphersCollection` | config | `Ciphers` |
| `Mongo:SeedPresets` | config | `true` in Development. Seeds each cipher type's starter templates when the type has none, and replaces every template when a type calls one of its own outdated. |

For Cosmos DB for MongoDB the connection string must include
`retryWrites=false`. Never commit credentials.

## Running locally

```bash
docker compose up -d mongo          # from the repo root
cd conundrum-ui-angular.Server
dotnet run                           # launch profile: starts the SPA proxy
# or name the database explicitly and skip the profile:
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
