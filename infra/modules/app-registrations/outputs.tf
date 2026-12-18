output "api_client_id" {
  description = "API registration client id (the server's AzureAd:ClientId)."
  value       = azuread_application.api.client_id
}

output "api_service_principal_object_id" {
  description = "Object id of the API's service principal (for permission grants)."
  value       = azuread_service_principal.api.object_id
}

output "api_scope_id" {
  description = "Id of the API's delegated scope (for required_resource_access)."
  value       = random_uuid.settings_scope.result
}

output "api_scope_value" {
  description = "Name of the API's delegated scope."
  value       = var.api_scope_value
}

output "api_scope" {
  description = "Full scope the SPA and tests request (auth settings apiScope)."
  value       = "api://${azuread_application.api.client_id}/${var.api_scope_value}"
}

output "spa_client_id" {
  description = "SPA registration client id (auth settings clientId)."
  value       = azuread_application.spa.client_id
}
