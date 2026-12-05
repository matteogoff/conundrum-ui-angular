# Stack 1 — persistent resources: the environment's resource group, monitoring, Key Vault,
# Cosmos DB for MongoDB and the App Service plan. The data lives here, so this stack is
# rarely destroyed; 3-app can be torn down and rebuilt on top of it.

locals {
  name   = "${var.app_name}-${var.environment}"
  suffix = random_string.suffix.result
  tags = merge(var.tags, {
    app         = var.app_name
    environment = var.environment
    managed-by  = "terraform"
  })

  # Reserved here so 2-identity can register the SPA redirect URI before 3-app creates the site.
  web_app_name = "app-${local.name}-${local.suffix}"
}

data "azurerm_client_config" "current" {}

# Globally unique names (Key Vault, Cosmos DB, web app, registry) share this suffix.
resource "random_string" "suffix" {
  length  = 4
  upper   = false
  special = false
}

resource "azurerm_resource_group" "main" {
  name     = "rg-${local.name}"
  location = var.location
  tags     = local.tags
}

# --- Monitoring --------------------------------------------------------------------------

resource "azurerm_log_analytics_workspace" "main" {
  name                = "log-${local.name}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  sku                 = "PerGB2018"
  retention_in_days   = var.log_retention_days
  daily_quota_gb      = var.log_daily_quota_gb
  tags                = local.tags
}

resource "azurerm_application_insights" "main" {
  name                = "appi-${local.name}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  workspace_id        = azurerm_log_analytics_workspace.main.id
  application_type    = "web"
  tags                = local.tags
}

# --- Key Vault ---------------------------------------------------------------------------

resource "azurerm_key_vault" "main" {
  name                       = "kv-${local.name}-${local.suffix}"
  resource_group_name        = azurerm_resource_group.main.name
  location                   = azurerm_resource_group.main.location
  tenant_id                  = data.azurerm_client_config.current.tenant_id
  sku_name                   = "standard"
  rbac_authorization_enabled = true
  purge_protection_enabled   = var.key_vault_purge_protection
  soft_delete_retention_days = var.key_vault_soft_delete_days
  tags                       = local.tags
}

resource "azurerm_role_assignment" "key_vault_secrets_officer" {
  for_each = toset(concat([data.azurerm_client_config.current.object_id], var.key_vault_secret_officer_ids))

  scope                = azurerm_key_vault.main.id
  role_definition_name = "Key Vault Secrets Officer"
  principal_id         = each.value
}

# Role assignments take a minute to reach Key Vault's data plane; without this pause the
# first apply fails with 403 when it writes secrets.
resource "time_sleep" "key_vault_rbac" {
  depends_on      = [azurerm_role_assignment.key_vault_secrets_officer]
  create_duration = "60s"
}

# --- Cosmos DB for MongoDB ---------------------------------------------------------------

resource "azurerm_cosmosdb_account" "main" {
  name                 = "cosmos-${local.name}-${local.suffix}"
  resource_group_name  = azurerm_resource_group.main.name
  location             = azurerm_resource_group.main.location
  offer_type           = "Standard"
  kind                 = "MongoDB"
  mongo_server_version = var.cosmos_mongo_version
  free_tier_enabled    = var.cosmos_free_tier
  minimal_tls_version  = "Tls12"
  tags                 = local.tags

  # DisableRateLimitingResponses = server-side retry of 429s (the driver runs with retryWrites=false).
  dynamic "capabilities" {
    for_each = concat(
      ["EnableMongo", "DisableRateLimitingResponses"],
      var.cosmos_serverless ? ["EnableServerless"] : [],
    )
    content {
      name = capabilities.value
    }
  }

  consistency_policy {
    consistency_level = "Session"
  }

  geo_location {
    location          = azurerm_resource_group.main.location
    failover_priority = 0
  }

  lifecycle {
    precondition {
      condition     = !(var.cosmos_serverless && var.cosmos_free_tier)
      error_message = "cosmos_serverless and cosmos_free_tier can't both be true."
    }
  }
}

resource "azurerm_cosmosdb_mongo_database" "main" {
  name                = var.mongo_database_name
  resource_group_name = azurerm_cosmosdb_account.main.resource_group_name
  account_name        = azurerm_cosmosdb_account.main.name
}

# The API reads it through Key Vault configuration (`--` = `:`). Cosmos connection strings
# already carry ssl=true and retrywrites=false.
resource "azurerm_key_vault_secret" "mongo_connection" {
  name         = "ConnectionStrings--ConundrumDBConnection"
  value        = azurerm_cosmosdb_account.main.primary_mongodb_connection_string
  key_vault_id = azurerm_key_vault.main.id
  content_type = "MongoDB connection string"

  depends_on = [time_sleep.key_vault_rbac]
}

# --- App Service plan --------------------------------------------------------------------

resource "azurerm_service_plan" "main" {
  name                = "asp-${local.name}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  os_type             = "Linux"
  sku_name            = var.app_service_plan_sku
  tags                = local.tags
}

# --- Delete protection -------------------------------------------------------------------

resource "azurerm_management_lock" "cosmos" {
  count = var.delete_locks_enabled ? 1 : 0

  name       = "do-not-delete"
  scope      = azurerm_cosmosdb_account.main.id
  lock_level = "CanNotDelete"
  notes      = "Holds every user's cipher settings."
}

resource "azurerm_management_lock" "key_vault" {
  count = var.delete_locks_enabled ? 1 : 0

  name       = "do-not-delete"
  scope      = azurerm_key_vault.main.id
  lock_level = "CanNotDelete"
  notes      = "Holds the environment's secrets."
}
