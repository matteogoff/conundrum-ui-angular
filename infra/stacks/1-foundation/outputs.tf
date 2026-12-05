output "resource_group_name" {
  description = "The environment's resource group (3-app deploys into it too)."
  value       = azurerm_resource_group.main.name
}

output "location" {
  description = "Region of the environment."
  value       = azurerm_resource_group.main.location
}

output "name_suffix" {
  description = "Random suffix shared by the globally unique resource names."
  value       = local.suffix
}

output "web_app_name" {
  description = "Name reserved for the App Service site that 3-app creates."
  value       = local.web_app_name
}

output "web_app_origin" {
  description = "Default origin of the site."
  value       = "https://${local.web_app_name}.azurewebsites.net"
}

output "service_plan_id" {
  description = "App Service plan id."
  value       = azurerm_service_plan.main.id
}

output "key_vault_id" {
  description = "Key Vault resource id."
  value       = azurerm_key_vault.main.id
}

output "key_vault_name" {
  description = "Key Vault name."
  value       = azurerm_key_vault.main.name
}

output "key_vault_uri" {
  description = "Key Vault URI (the API's VaultUri setting)."
  value       = azurerm_key_vault.main.vault_uri
}

output "log_analytics_workspace_id" {
  description = "Log Analytics workspace id."
  value       = azurerm_log_analytics_workspace.main.id
}

output "application_insights_connection_string" {
  description = "Application Insights connection string."
  value       = azurerm_application_insights.main.connection_string
  sensitive   = true
}

output "cosmos_account_name" {
  description = "Cosmos DB account name."
  value       = azurerm_cosmosdb_account.main.name
}

output "mongo_database_name" {
  description = "Database the API uses."
  value       = azurerm_cosmosdb_mongo_database.main.name
}
