# Stack 3 — the site: one Linux App Service running the server's container image, which
# serves both the API (/api) and the Angular host + remotes (wwwroot), plus the container
# registry it pulls from. Safe to destroy and recreate; data stays in 1-foundation.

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

data "terraform_remote_state" "identity" {
  backend = "azurerm"
  config = {
    resource_group_name  = var.state_resource_group_name
    storage_account_name = var.state_storage_account_name
    container_name       = var.state_container_name
    key                  = "${var.environment}/identity.tfstate"
    use_azuread_auth     = true
  }
}

locals {
  foundation = data.terraform_remote_state.foundation.outputs
  identity   = data.terraform_remote_state.identity.outputs
  tags = merge(var.tags, {
    app         = var.app_name
    environment = var.environment
    managed-by  = "terraform"
  })
}

# --- Container registry ------------------------------------------------------------------

resource "azurerm_container_registry" "main" {
  name                = "cr${var.app_name}${var.environment}${local.foundation.name_suffix}"
  resource_group_name = local.foundation.resource_group_name
  location            = local.foundation.location
  sku                 = "Basic"
  admin_enabled       = false
  tags                = local.tags
}

# --- Site --------------------------------------------------------------------------------

resource "azurerm_linux_web_app" "main" {
  name                    = local.foundation.web_app_name
  resource_group_name     = local.foundation.resource_group_name
  location                = local.foundation.location
  service_plan_id         = local.foundation.service_plan_id
  https_only              = true
  client_affinity_enabled = false
  tags                    = local.tags

  identity {
    type = "SystemAssigned"
  }

  site_config {
    always_on                               = var.always_on
    ftps_state                              = "Disabled"
    http2_enabled                           = true
    minimum_tls_version                     = "1.2"
    container_registry_use_managed_identity = true

    application_stack {
      # Placeholder until the first deploy; scripts/deploy-app.ps1 pins an immutable tag.
      docker_image_name   = "${var.image_repository}:latest"
      docker_registry_url = "https://${azurerm_container_registry.main.login_server}"
    }
  }

  app_settings = {
    ASPNETCORE_ENVIRONMENT = var.aspnetcore_environment
    # The aspnet:10.0 image listens on 8080; App Service terminates TLS in front of it.
    WEBSITES_PORT                       = "8080"
    WEBSITES_ENABLE_APP_SERVICE_STORAGE = "false"
    ASPNETCORE_FORWARDEDHEADERS_ENABLED = "true"

    # The Mongo connection string (and anything else secret) is read from Key Vault.
    VaultUri            = local.foundation.key_vault_uri
    AzureAd__ClientId   = local.identity.api_client_id
    Mongo__DatabaseName = local.foundation.mongo_database_name
    Mongo__SeedPresets  = tostring(var.seed_presets)

    APPLICATIONINSIGHTS_CONNECTION_STRING = local.foundation.application_insights_connection_string
    # The server reads this name; appsettings.json holds no connection string.
    ApplicationInsights__ConnectionString = local.foundation.application_insights_connection_string
  }

  logs {
    detailed_error_messages = false
    failed_request_tracing  = false

    # Container stdout for `az webapp log tail`.
    application_logs {
      file_system_level = "Information"
    }

    http_logs {
      file_system {
        retention_in_days = 3
        retention_in_mb   = 35
      }
    }
  }

  lifecycle {
    # The image is owned by scripts/deploy-app.ps1 after the first deploy. The tag is the portal's
    # own link from the site to its Application Insights resource.
    ignore_changes = [
      site_config[0].application_stack[0].docker_image_name,
      tags["hidden-link: /app-insights-resource-id"],
    ]
  }
}

# 2-identity registered the SPA redirect URI from the name 1-foundation reserved. If Azure gave the
# site a different default hostname, sign-in fails with a redirect URI mismatch.
check "spa_redirect_matches_site" {
  assert {
    condition     = "https://${azurerm_linux_web_app.main.default_hostname}" == local.foundation.web_app_origin
    error_message = "The site's hostname (${azurerm_linux_web_app.main.default_hostname}) isn't the origin 2-identity registered (${local.foundation.web_app_origin}). Add the real origin to extra_spa_origins and re-apply 2-identity."
  }
}

# --- Custom domains ----------------------------------------------------------------------
# Each host name is bound to the site and gets a free App Service managed certificate (renewed
# by Azure). Both need the domain's DNS records first; see "Custom domain" in infra/README.md.

resource "azurerm_app_service_custom_hostname_binding" "custom" {
  for_each = toset(var.custom_domains)

  hostname            = each.value
  app_service_name    = azurerm_linux_web_app.main.name
  resource_group_name = azurerm_linux_web_app.main.resource_group_name

  lifecycle {
    # Owned by azurerm_app_service_certificate_binding.custom.
    ignore_changes = [ssl_state, thumbprint]
  }
}

resource "azurerm_app_service_managed_certificate" "custom" {
  for_each = azurerm_app_service_custom_hostname_binding.custom

  custom_hostname_binding_id = each.value.id

  lifecycle {
    # The provider can't read this back, so without it an imported certificate (one first added
    # in the portal) would be destroyed and issued again. It still applies when creating one.
    ignore_changes = [custom_hostname_binding_id]
  }
}

resource "azurerm_app_service_certificate_binding" "custom" {
  for_each = azurerm_app_service_managed_certificate.custom

  hostname_binding_id = azurerm_app_service_custom_hostname_binding.custom[each.key].id
  certificate_id      = each.value.id
  ssl_state           = "SniEnabled"
}

# Sign-in on a custom domain needs its redirect URI on the SPA registration (2-identity).
check "custom_domains_can_sign_in" {
  assert {
    condition = alltrue([
      for domain in var.custom_domains :
      anytrue([for uri in local.identity.spa_redirect_uris : startswith(uri, "https://${domain}/")])
    ])
    error_message = "A custom domain has no SPA redirect URI, so sign-in on it fails. Add \"https://<domain>\" to extra_spa_origins in identity.tfvars and re-apply 2-identity."
  }
}

resource "azurerm_role_assignment" "site_acr_pull" {
  scope                = azurerm_container_registry.main.id
  role_definition_name = "AcrPull"
  principal_id         = azurerm_linux_web_app.main.identity[0].principal_id
}

resource "azurerm_role_assignment" "site_key_vault" {
  scope                = local.foundation.key_vault_id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = azurerm_linux_web_app.main.identity[0].principal_id
}

resource "azurerm_monitor_diagnostic_setting" "site" {
  name                       = "to-log-analytics"
  target_resource_id         = azurerm_linux_web_app.main.id
  log_analytics_workspace_id = local.foundation.log_analytics_workspace_id

  enabled_log {
    category = "AppServiceConsoleLogs"
  }

  enabled_log {
    category = "AppServiceHTTPLogs"
  }

  enabled_log {
    category = "AppServicePlatformLogs"
  }

  enabled_metric {
    category = "AllMetrics"
  }
}
