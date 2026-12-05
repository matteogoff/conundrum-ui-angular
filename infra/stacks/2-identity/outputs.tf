output "tenant_id" {
  description = "Tenant that holds the registrations and test accounts."
  value       = data.azuread_client_config.current.tenant_id
}

output "api_client_id" {
  description = "API registration client id (the server's AzureAd:ClientId)."
  value       = azuread_application.api.client_id
}

output "api_scope" {
  description = "Scope the SPA and tests request (auth.config.ts apiScope)."
  value       = "api://${azuread_application.api.client_id}/${local.api_scope_value}"
}

output "spa_client_id" {
  description = "SPA registration client id (auth.config.ts clientId)."
  value       = azuread_application.spa.client_id
}

output "spa_redirect_uris" {
  description = "Redirect URIs registered for the SPA."
  value       = local.spa_redirect_uris
}

output "test_client_id" {
  description = "Public client the automated tests use to get tokens."
  value       = azuread_application.tests.client_id
}

output "test_user_names" {
  description = "Test account UPNs (passwords are in Key Vault as E2E--Users--<n>--Password)."
  value       = azuread_user.test[*].user_principal_name
}
