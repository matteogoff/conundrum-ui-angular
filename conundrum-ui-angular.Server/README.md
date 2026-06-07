# conundrum-ui-angular.Server

The ASP.NET Core (.NET 8) Web API back end for **Conundrum**, a cipher-machine
simulator. It exposes HTTP endpoints for encoding text through Enigma machines,
manages stored cipher settings, and serves the Angular single-page app
(`conundrum-ui-angular.client`) as static files.

The cipher logic itself lives in the [`Conundrum.Core`](../Conundrum.Core/)
solution; this project is the web/hosting layer that wraps it.

## Responsibilities

- **Cipher API** — encode characters/strings via the `Conundrum.Enigma` engine.
- **Cipher settings** — provide and (via the DB adapters) persist machine
  configurations.
- **SPA host** — serve the built Angular client and fall back to `index.html`.
- **Cross-cutting** — Swagger/OpenAPI docs, Application Insights telemetry, and
  configuration/secrets from Azure Key Vault.

## Tech stack

- ASP.NET Core Web API, **.NET 8** (`Microsoft.NET.Sdk.Web`), nullable + implicit
  usings enabled.
- **MongoDB.Driver** (with `Mongo2Go` for in-memory testing) and
  **Microsoft.Azure.Cosmos** — two interchangeable persistence back ends.
- **Azure.Identity** + Key Vault configuration provider (`VaultUri` env var).
- **Application Insights** telemetry.
- **Swashbuckle** for Swagger UI.
- References `Conundrum.Model`, `Conundrum.Crypto`, and `Conundrum.Enigma` from
  `Conundrum.Core`.

## Project layout

| Folder | Contents |
| --- | --- |
| `Controllers/` | API endpoints — `EncryptController`, `MessageController`, `CipherSettingsController`. |
| `Factory/` | Object construction — `EnigmaMachineFactory` (presets), `ConundrumDbFactory` (DB adapter wiring), `ICryptoFactory`. |
| `Adapters/` | Persistence — `IConundrumDBAdapter<T>` with `ConundrumMongoDBAdapter<T>` and `ConundrumCosmosDBAdapter<T>` implementations. |
| `Models/` | Web request/response DTOs (`EncodeRequest`/`Response`, `MessageRequest`/`Response`) and server-side setting shapes. |
| `Properties/` | `launchSettings.json` and service-dependency configuration. |
| `Program.cs` | Application bootstrap and middleware pipeline. |

## Architecture

### Request flow

```
Angular client / Swagger
        │  HTTP (api/[controller])
        ▼
   Controller  ──►  Factory  ──►  Conundrum.Core cipher engine
        │                              (ICipherMachine)
        └──►  ConundrumDbFactory ──► IConundrumDBAdapter<T> ──► MongoDB / Cosmos DB
```

- **Controllers** are thin: they validate input, call a factory to obtain an
  `ICipherMachine`, run `Encode`, and shape the response. `EncryptController` and
  `MessageController` currently construct a machine per request via
  `EnigmaMachineFactory.Create(EnigmaPreset.OneRotor)`.
- **`EnigmaMachineFactory`** builds pre-wired Enigma machines from an
  `EnigmaPreset` (`OneRotor`, `ThreeRotor`), hiding rotor/reflector/plugboard
  wiring from the controllers.
- **Persistence** is abstracted behind the generic `IConundrumDBAdapter<T>`
  (CRUD + `InitializeAsync`). `ConundrumDbFactory.Create<T>()` reads connection
  settings from configuration and returns a MongoDB-backed adapter; a Cosmos DB
  implementation exists for the same interface. The type parameter `T` must
  implement `Conundrum.Model.IContainerCollection`, which supplies the
  collection/container name.

### API endpoints

| Method | Route | Controller | Purpose |
| --- | --- | --- | --- |
| `POST` | `api/encrypt` | `EncryptController` | Encode a string; returns input, output, and rotor positions. |
| `POST` | `api/message` | `MessageController` | Encode a message string. |
| `PUT` | `api/message` | `MessageController` | Encode a single character. |
| `GET` | `api/ciphersettings` | `CipherSettingsController` | Return sample cipher settings. |

Routes follow the `[Route("api/[controller]")]` convention. Browse the live
contract at `/swagger` in Development.

### Configuration & secrets

- `Program.cs` requires the **`VaultUri`** environment variable and loads secrets
  from Azure Key Vault using `DefaultAzureCredential`. The app will not start
  without it (see [Running locally](#running-locally)).
- `appsettings.json` holds logging levels and the Application Insights connection
  string. Database connection strings
  (`ConnectionStrings:ConundrumDBConnection`, `:ConundrumDBName`) come from Key
  Vault / user secrets / environment variables, resolved by `ConundrumDbFactory`.
- `ConundrumDbFactory` also wires up user secrets (`UserSecretsId` in the
  `.csproj`).

## Running locally

The app reads `VaultUri` at startup, so it must be set. `launchSettings.json`
already provides it for the VS/`dotnet run` profiles
(`https://conundrumkvdev.vault.azure.net/`), and you must be authenticated to
Azure (e.g. `az login`) so `DefaultAzureCredential` can read the vault.

```bash
# from the conundrum-ui-angular.Server directory
dotnet run                       # uses the launchSettings "http"/"https" profile
```

Default URLs (Development):

- API + Swagger: `https://localhost:7020/swagger` (or `http://localhost:5080`)
- The SPA proxy launches the Angular client (`npm start`) automatically via
  `Microsoft.AspNetCore.SpaProxy`.

Build and test the cipher core alongside it from the repo root with
`dotnet build` / `dotnet test` on `Conundrum.Core/Conundrum.Core.sln`.

## Docker

A multi-stage [`Dockerfile`](Dockerfile) builds both the .NET API and the Angular
client (it installs Node + the Angular CLI in the build stage), then publishes a
runtime image on `mcr.microsoft.com/dotnet/aspnet:8.0` exposing ports 8080/8081.
Provide `VaultUri` (and Azure credentials) to the container at runtime.

```bash
# from the repo root (build context must include both projects)
docker build -t conundrum-server -f conundrum-ui-angular.Server/Dockerfile .
```
