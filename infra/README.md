# Conundrum infrastructure (Terraform)

Each environment (`prod` always; `uat`, `beta`, … when needed) is three Terraform stacks
applied in order. Every environment gets its own resource group, Entra app registrations, test
accounts and state files.

| # | Stack | What it creates | Lifetime |
| --- | --- | --- | --- |
| 1 | [`stacks/1-foundation`](stacks/1-foundation) | Resource group `rg-conundrum-<env>`, Log Analytics + Application Insights, Key Vault (RBAC), Cosmos DB for MongoDB (serverless, Mongo 7.0) + database, Linux App Service plan. Writes the Mongo connection string to Key Vault. | Persistent: holds the data |
| 2 | [`stacks/2-identity`](stacks/2-identity) | Entra registrations: **API** (`api://<id>/Settings.ReadWrite`, v2 tokens), **Web** SPA (redirect `https://<site>/redirect`, pre-authorized for the API), **Test Automation** public client; **3 test accounts**. Writes the test settings to Key Vault. | Persistent-ish |
| 3 | [`stacks/3-app`](stacks/3-app) | Container registry, the **App Service** site (container, system-assigned identity, AcrPull + Key Vault Secrets User), diagnostics to Log Analytics, and any [custom domains](#custom-domain) with their certificates. | Disposable |
| – | [`stacks/local`](stacks/local) | Stand-alone, `dev` environment only: an **API** + **Web** SPA registration for a dev host at `https://localhost:50700`. No Azure resources. See [Local sign-in](#local-sign-in). | Persistent |

```
infra/
  environments/<env>/   backend.hcl, common.tfvars, foundation.tfvars, identity.tfvars, app.tfvars
  environments/dev/     backend.hcl, common.tfvars (only the local stack)
  modules/              app-registrations (API + SPA registrations, used by 2-identity and local)
  scripts/              bootstrap-state.ps1, tf.ps1, deploy-app.ps1
  stacks/               1-foundation, 2-identity, 3-app, local
```

Stacks read earlier stacks' outputs through `terraform_remote_state`. Stack 1 reserves the site
name, so stack 2 can register the SPA redirect URI before stack 3 creates the site.

## One App Service serves both the site and the API

There's no separate static-site host. The server's [Dockerfile](../conundrum-ui-angular.Server/Dockerfile)
builds the Angular host and both Native Federation remotes into `wwwroot/` (remotes under
`/remotes/<name>/`, plus a same-origin `federation.manifest.json`). `Program.cs` serves them as
static files with an `index.html` fallback, and maps `/api` behind Entra sign-in. Because it's one
origin, there's no CORS setup, and MSAL's `/api/*` interceptor works unchanged.

Each environment has its own Entra registrations, but the client keeps its ids as compile-time
constants (`src/app/auth.settings.ts`). So the image is built **per environment**:
`deploy-app.ps1` passes `SPA_CLIENT_ID`/`API_CLIENT_ID` build args, and the Dockerfile substitutes
them for the placeholders. To build once and promote the same image through environments, move
those ids to a runtime config endpoint instead.

## Local sign-in

A dev host (`npm start`, or `dotnet run` with the SPA proxy) signs in with its own pair of
registrations, **Conundrum (dev, local) API / Web**, from [`stacks/local`](stacks/local). They're
already created, and their ids are committed (client ids aren't secret):

| Where | Setting | Value from `tf.ps1 -Environment dev -Stack local -Command output` |
| --- | --- | --- |
| `conundrum-ui-angular.client/src/app/auth.settings.development.ts` | `clientId`, `apiScope` | `spa_client_id`, `api_scope` |
| `conundrum-ui-angular.Server/appsettings.Development.json` | `AzureAd:ClientId` | `api_client_id` |

Development builds swap `auth.settings.development.ts` in for `auth.settings.ts`
(`fileReplacements` in the host's `project.json`); production builds keep the placeholders for the
Dockerfile. Anyone with a work, school or personal Microsoft account can sign in locally. The
registrations only allow `https://localhost:50700/redirect`.

To re-create them (e.g. in another tenant), or to add an origin through `spa_origins`:

```powershell
./infra/scripts/bootstrap-state.ps1 -Environment dev   # once: state storage + environments/dev/backend.hcl
./infra/scripts/tf.ps1 -Environment dev -Stack local -Command apply
./infra/scripts/tf.ps1 -Environment dev -Stack local -Command output
```

Then copy the new ids into the two files above.

## Prerequisites

- Terraform ≥ 1.9, Azure CLI, PowerShell 7.
- `az login` as someone who can create resources and role assignments in the subscription
  (Owner) **and** create app registrations, users and tenant-wide consent in Entra (e.g. Global
  Administrator). The `azuread` provider uses the Azure CLI sign-in.

## Create an environment

```powershell
# 0. Once per subscription: the state storage account. Also writes environments/<env>/backend.hcl.
./infra/scripts/bootstrap-state.ps1 -Environment prod

# 1-3. Plan, then apply, each stack in order.
./infra/scripts/tf.ps1 -Environment prod -Stack foundation -Command apply
./infra/scripts/tf.ps1 -Environment prod -Stack identity   -Command apply
./infra/scripts/tf.ps1 -Environment prod -Stack app        -Command apply

# 4. Build the image in Azure (ACR Tasks), push it, and point the site at it.
./infra/scripts/deploy-app.ps1 -Environment prod          # or -LocalDocker to build locally
```

On first start the API creates its collections and indexes, and seeds the preset templates
(`Mongo__SeedPresets=true`). The site shows container errors until the first deploy, because the
initial image (`conundrum:latest`) doesn't exist yet. After that, `deploy-app.ps1` owns the image
tag (Terraform ignores it). To roll back, run `az webapp config container set` with an earlier tag.

### A new environment (uat, beta, …)

1. Run `bootstrap-state.ps1 -Environment uat`. It reuses the state account and writes `environments/uat/backend.hcl`.
2. Copy `environments/prod/*.tfvars` to `environments/uat/`, then set `environment = "uat"` in
   `common.tfvars`. Suggested non-prod values:
   - `foundation.tfvars`: `key_vault_purge_protection = false`, `key_vault_soft_delete_days = 7`, `delete_locks_enabled = false`
   - `identity.tfvars`: `extra_spa_origins = ["https://localhost:50700"]` to let a local dev host sign in against this environment
3. Apply the three stacks, then deploy (same commands as above, with `-Environment uat`).

Environment names are 2–6 lowercase characters (they're part of the Key Vault name).

### Custom domain

The site answers on `https://<site>.azurewebsites.net`. To serve it on your own host name too
(prod uses `conundrum.jagerlab.net`), with a free App Service managed certificate that Azure
renews:

1. Create two DNS records where the domain is hosted. DNS isn't managed by Terraform.

   | Type | Name | Value |
   | --- | --- | --- |
   | CNAME | `<host>` (e.g. `conundrum`) | `<site>.azurewebsites.net` (stack 3's `web_app_name`) |
   | TXT | `asuid.<host>` | `tf.ps1 -Environment prod -Stack app -Command output -ExtraArgs '-raw','custom_domain_verification_id'` |

2. Add the origin to `extra_spa_origins` in `identity.tfvars` (`"https://conundrum.example.com"`)
   and apply `identity`, so the SPA registration accepts sign-in there.
3. Add the host name to `custom_domains` in `app.tfvars` (`"conundrum.example.com"`) and apply
   `app`. It binds the host name, issues the certificate and turns on HTTPS for it. The apply fails
   if the DNS records aren't visible yet, and warns if step 2 was skipped.

The image needs no rebuild: the client's redirect path is relative, so it works on either host
name. Managed certificates don't cover wildcard names.

A host name that was first added in the portal can be adopted without re-issuing its certificate:
add it to `custom_domains`, then import the binding, the certificate and the certificate binding
(`terraform import`, or temporary `import` blocks) before applying.

### Tear down a non-prod environment

Destroy in reverse: `app`, then `identity`, then `foundation` (`-Command destroy`). Prod has a
delete lock on Cosmos DB and purge protection on the Key Vault. Set `delete_locks_enabled = false`
and apply before destroying prod foundation. The vault itself isn't locked: a lock would also block
deleting the role assignments on it, which `app` needs to do when it's destroyed. With purge protection on, a destroyed vault stays soft-deleted for 90 days. A
re-created environment gets a new random name suffix, so that doesn't block it.

## Configuration the site receives

App settings (stack 3): `ASPNETCORE_ENVIRONMENT=Production`, `VaultUri`, `AzureAd__ClientId`,
`Mongo__DatabaseName`, `Mongo__SeedPresets`, Application Insights connection string,
`WEBSITES_PORT=8080`, `ASPNETCORE_FORWARDEDHEADERS_ENABLED=true`.

Key Vault secrets (loaded through `VaultUri` with the site's managed identity):

| Secret | Written by | Used by |
| --- | --- | --- |
| `ConnectionStrings--ConundrumDBConnection` | 1-foundation | API |
| `E2E--TenantId`, `E2E--ClientId`, `E2E--ApiScope` | 2-identity | automated tests |
| `E2E--Users--<n>--UserName` / `--Password` (n = 0..2) | 2-identity | automated tests |

Key Vault configuration also overrides app settings, so don't put a conflicting `AzureAd--ClientId`
secret in the vault.

## Test accounts

Stack 2 creates `conundrum-<env>-test1..3@<tenant>.onmicrosoft.com` with random passwords (no
expiry). It also creates a single-tenant **Test Automation** public client with tenant-wide consent
to the API scope, so tests can get a real access token without a browser:

```
POST https://login.microsoftonline.com/<E2E--TenantId>/oauth2/v2.0/token
grant_type=password&client_id=<E2E--ClientId>&scope=<E2E--ApiScope>&username=...&password=...
```

The UI suite can also sign in through the real Microsoft login page with the same credentials.

Caveats:
- The username/password flow fails for any account that MFA applies to. If the tenant enables
  security defaults or a Conditional Access policy that requires MFA, exclude the test accounts
  (Conditional Access needs Entra ID P1) or switch the UI tests to the interactive login page.
- The current E2E suites use the `Testing` environment's `X-Test-User` header. Running them
  against a deployed environment needs a token-acquisition step built on the secrets above.
  Deployed sites never run as `Testing`, and stack 3 rejects that value.
