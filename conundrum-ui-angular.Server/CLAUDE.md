# CLAUDE.md — conundrum-ui-angular.Server

Guidance for working in the ASP.NET Core back end. See [README.md](README.md) for
the architectural overview; this file focuses on conventions and how to add code.

## What this is

The .NET 8 Web API host for Conundrum. It wraps the cipher engine in
[`Conundrum.Core`](../Conundrum.Core/) behind HTTP endpoints, persists cipher
settings via swappable MongoDB/Cosmos adapters, and serves the Angular SPA
(`conundrum-ui-angular.client`). All real cipher logic belongs in
`Conundrum.Core`, not here — this project is the web/hosting/persistence layer.

## Project map

- **`Controllers/`** — `[ApiController]` endpoints under `api/[controller]`. Keep
  them thin: validate, delegate to a factory/engine, shape the DTO response.
- **`Factory/`** — `EnigmaMachineFactory` (preset machines via the `EnigmaPreset`
  enum), `ConundrumDbFactory` (builds `IConundrumDBAdapter<T>` from config),
  `ICryptoFactory`.
- **`Adapters/`** — `IConundrumDBAdapter<T>` (CRUD + `InitializeAsync`) with
  `ConundrumMongoDBAdapter<T>` and `ConundrumCosmosDBAdapter<T>`.
- **`Models/`** — web request/response DTOs and server-side setting shapes.
  Distinct from `Conundrum.Model`; don't confuse the two (see below).
- **`Program.cs`** — bootstrap + middleware pipeline.
- **`Properties/launchSettings.json`** — run profiles and the `VaultUri` env var.

## Key facts (read before editing)

- **Startup needs `VaultUri`.** `Program.cs` calls
  `Environment.GetEnvironmentVariable("VaultUri")!` and adds Azure Key Vault to
  configuration. Without it (and Azure auth, e.g. `az login`) the app throws at
  startup. The launch profiles already set it.
- **Two `ICipherSetting` / `CipherSetting` / `RotorSetting` / `ReflectorSetting`
  / `PlugBoardSetting` types exist** — one set in `conundrum_ui_angular.Server.Models`
  (web DTOs) and one in `Conundrum.Model` (domain/persistence). They are *not*
  interchangeable. Always check which namespace you're in.
- **Persistence is generic over `T : IContainerCollection`** (from
  `Conundrum.Model`). `T` supplies its own `CollectionName`;
  `ConundrumDbFactory.Create<T>()` uses it to pick the Mongo collection.
- **Connection strings** (`ConnectionStrings:ConundrumDBConnection`,
  `:ConundrumDBName`) come from Key Vault / user secrets / env vars — never
  hard-code or commit them. `appsettings.json` holds only logging + the App
  Insights connection string.
- Controllers currently `new` a machine per request through
  `EnigmaMachineFactory`; machines are stateful (rotors advance on `Encode`), so a
  fresh instance per request is intentional. Keep that in mind before introducing
  DI singletons.

## Conventions

- Target **.NET 8**, nullable + implicit usings enabled — don't add redundant
  `using` lines.
- Root namespace is `conundrum_ui_angular.Server` (underscores).
- Controllers: `[ApiController]` + `[Route("api/[controller]")]`, constructor
  injection of `ILogger<T>`, `[Http*]` attributes per action.
- Logging via the injected `ILogger<T>` (`LogTrace`/`LogError`). The cipher engine
  itself uses `Debug.WriteLine` — don't add that here.
- XML doc comments on public members, matching the existing style.

## How to add code

### A new API endpoint
1. Add an action to the relevant controller, or create a new
   `[ApiController]` deriving from `ControllerBase` with
   `[Route("api/[controller]")]`.
2. Inject `ILogger<T>` via the constructor. Obtain cipher machines through a
   factory, not by hand-wiring rotors in the controller.
3. Define request/response shapes in `Models/` (don't expose `Conundrum.Model`
   types directly across the API boundary).
4. It auto-registers via `AddControllers()` / `MapControllers()`; verify it in
   `/swagger`.

### A new Enigma preset
Add a value to `EnigmaPreset` and a corresponding `Configure…` method +
`switch` arm in `EnigmaMachineFactory`. Build the machine from
`Conundrum.Enigma` types (`Rotor`, `Reflector`, `PlugBoard`).

### A new persisted entity
1. Model it in `Conundrum.Model` implementing `IContainerCollection` (it must
   expose a `CollectionName`). Persistence types belong in the core model, not in
   the server `Models/` folder.
2. Resolve an adapter with `ConundrumDbFactory.Create<YourType>()`; it returns an
   `IConundrumDBAdapter<YourType>`.
3. For Cosmos support, the entity must implement `IPartitionKeyProvider`
   (see `ConundrumCosmosDBAdapter<T>`).

### A new persistence back end
Implement `IConundrumDBAdapter<T>` and wire it up in `ConundrumDbFactory`
(mirror the existing Mongo path). Keep the generic `T : IContainerCollection`
constraint.

## Build & run

```bash
# from this directory; launch profiles supply VaultUri (Azure auth required)
dotnet run
```

Swagger UI: `https://localhost:7020/swagger` (Development). For Docker, use the
multi-stage [`Dockerfile`](Dockerfile) with the repo root as build context.
