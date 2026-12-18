# Stack 2 — Entra ID: the API and SPA app registrations, a public client for automated tests,
# and the test accounts. Client ids and test credentials are written to the environment's Key
# Vault (from 1-foundation).

data "terraform_remote_state" "foundation" {
  backend = "azurerm"
  config = {
    resource_group_name  = var.state_resource_group_name
    storage_account_name = var.state_storage_account_name
    container_name       = var.state_container_name
    key                  = "${var.environment}/foundation.tfstate"
    use_azuread_auth     = true
  }
}

data "azuread_client_config" "current" {}

data "azuread_domains" "initial" {
  only_initial = true
}

locals {
  foundation = data.terraform_remote_state.foundation.outputs
  label      = "Conundrum (${var.environment})"
  owners     = [data.azuread_client_config.current.object_id]

  # Must match REDIRECT_PATH in the client (src/app/redirect-path.ts).
  spa_redirect_uris = [
    for origin in concat([local.foundation.web_app_origin], var.extra_spa_origins) : "${trimsuffix(origin, "/")}/redirect"
  ]

  api_scope_value  = "Settings.ReadWrite"
  test_user_domain = coalesce(var.test_user_domain, data.azuread_domains.initial.domains[0].domain_name)
}

# --- API and SPA -------------------------------------------------------------------------
# The API registration the server validates tokens for, and the SPA registration MSAL signs in
# with (redirect URI per origin). Shared with stacks/local.

module "registrations" {
  source = "../../modules/app-registrations"

  label             = local.label
  owners            = local.owners
  spa_redirect_uris = local.spa_redirect_uris
  api_scope_value   = local.api_scope_value
}

# --- Test automation ---------------------------------------------------------------------
# A public client that lets automated tests get API tokens for the test accounts without a
# browser (username/password flow). Single-tenant, so only this tenant's accounts can use it.

resource "azuread_application" "tests" {
  display_name                   = "${local.label} Test Automation"
  owners                         = local.owners
  sign_in_audience               = "AzureADMyOrg"
  fallback_public_client_enabled = true

  required_resource_access {
    resource_app_id = module.registrations.api_client_id

    resource_access {
      id   = module.registrations.api_scope_id
      type = "Scope"
    }
  }
}

resource "azuread_service_principal" "tests" {
  client_id = azuread_application.tests.client_id
  owners    = local.owners
}

# Tenant-wide consent: the username/password flow can't show a consent prompt.
resource "azuread_service_principal_delegated_permission_grant" "tests" {
  service_principal_object_id          = azuread_service_principal.tests.object_id
  resource_service_principal_object_id = module.registrations.api_service_principal_object_id
  claim_values                         = [local.api_scope_value]
}

resource "random_password" "test_user" {
  count = var.test_user_count

  length           = 24
  special          = true
  override_special = "!#%*-_=+"
  min_lower        = 2
  min_upper        = 2
  min_numeric      = 2
  min_special      = 2
}

resource "azuread_user" "test" {
  count = var.test_user_count

  user_principal_name         = "${var.app_name}-${var.environment}-test${count.index + 1}@${local.test_user_domain}"
  display_name                = "${local.label} Test User ${count.index + 1}"
  mail_nickname               = "${var.app_name}-${var.environment}-test${count.index + 1}"
  password                    = random_password.test_user[count.index].result
  force_password_change       = false
  disable_password_expiration = true
}

# --- Key Vault ---------------------------------------------------------------------------
# Test settings, shaped for .NET configuration binding (`--` = `:`), e.g. E2E:Users:0:UserName.

locals {
  e2e_secret_names = concat(
    ["E2E--TenantId", "E2E--ClientId", "E2E--ApiScope"],
    flatten([for i in range(var.test_user_count) : ["E2E--Users--${i}--UserName", "E2E--Users--${i}--Password"]]),
  )
  e2e_secrets = merge(
    {
      "E2E--TenantId" = data.azuread_client_config.current.tenant_id
      "E2E--ClientId" = azuread_application.tests.client_id
      "E2E--ApiScope" = module.registrations.api_scope
    },
    { for i, user in azuread_user.test : "E2E--Users--${i}--UserName" => user.user_principal_name },
    { for i, password in random_password.test_user : "E2E--Users--${i}--Password" => password.result },
  )
}

resource "azurerm_key_vault_secret" "e2e" {
  for_each = toset(local.e2e_secret_names)

  name         = each.value
  value        = local.e2e_secrets[each.value]
  key_vault_id = local.foundation.key_vault_id
}
